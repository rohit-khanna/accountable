import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { expect, test } from 'vitest'

// Shared code never imports an area, and an area never imports another, so each area can be built alone.
// See docs/specs/data.md. Only relative paths are checked, as the frontend has no path aliases.
const SRC = import.meta.dirname
const AREAS = ['crm', 'products', 'company', 'money'].map((area) => join(SRC, area))
// App.tsx puts the app together, and test-utils.tsx makes test data and draws the whole app.
const ALLOWED = ['App.tsx', 'test-utils.tsx']

// The path in `from '...'` (which covers `export ... from`), `import('...')`, a bare `import '...'` and `vi.mock('...')`.
const IMPORT_PATH = /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bvi\.mock\(\s*)['"]([^'"]+)['"]/g

const isIn = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`)

/** The area folder a file is in, or undefined for shared code. */
const areaOf = (file: string) => AREAS.find((area) => isIn(file, area))

/** The relative imports in a file that point into an area other than its own. */
function areaImports(file: string, source: string): string[] {
  const own = areaOf(file)
  return [...source.matchAll(IMPORT_PATH)]
    .map((match) => match[1])
    .filter((path) => path.startsWith('.'))
    .filter((path) => {
      const target = resolve(dirname(file), path)
      return AREAS.some((area) => area !== own && isIn(target, area))
    })
}

function checkedFiles(): string[] {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.tsx?$/.test(path))
    .filter((path) => !ALLOWED.includes(path))
    .map((path) => join(SRC, path))
}

test('no file imports an area it is not in', () => {
  const found = Object.fromEntries(
    checkedFiles()
      .map((file) => [relative(SRC, file), areaImports(file, readFileSync(file, 'utf8'))] as const)
      .filter(([, paths]) => paths.length > 0),
  )
  expect(found).toEqual({})
})

test('each kind of import of the CRM is caught', () => {
  const example = [
    "import { api } from '../crm/api'",
    "const page = await import('../crm/pages/Deals')",
    "vi.mock('../crm/lib/stages')",
    "import '../crm/styles.css'",
  ].join('\n')
  expect(areaImports(join(SRC, 'components', 'Example.tsx'), example)).toEqual([
    '../crm/api',
    '../crm/pages/Deals',
    '../crm/lib/stages',
    '../crm/styles.css',
  ])
})

test('one area importing another is caught, but not its own files', () => {
  const example = "import { api } from '../../crm/api'\nimport { price } from '../lib/price'"
  expect(areaImports(join(SRC, 'products', 'pages', 'Example.tsx'), example)).toEqual(['../../crm/api'])
})

test('shared imports, and a folder whose name only starts with crm, are not caught', () => {
  const example = "import { api } from './api'\nimport x from './crmish/x'\nimport { useState } from 'react'"
  expect(areaImports(join(SRC, 'Example.tsx'), example)).toEqual([])
})
