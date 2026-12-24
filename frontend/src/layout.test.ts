import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { expect, test } from 'vitest'

// Shared code never imports an area, so a new area can be built without the CRM. See docs/specs/data.md.
// Only relative paths are checked, as the frontend has no path aliases.
const SRC = import.meta.dirname
const CRM = join(SRC, 'crm')
// App.tsx puts the app together, and test-utils.tsx makes CRM test data and draws the whole app.
const ALLOWED = ['App.tsx', 'test-utils.tsx']

// The path in `from '...'` (which covers `export ... from`), `import('...')`, a bare `import '...'` and `vi.mock('...')`.
const IMPORT_PATH = /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bvi\.mock\(\s*)['"]([^'"]+)['"]/g

/** The relative imports in a file that point into src/crm/. */
function crmImports(file: string, source: string): string[] {
  return [...source.matchAll(IMPORT_PATH)]
    .map((match) => match[1])
    .filter((path) => path.startsWith('.'))
    .filter((path) => {
      const target = resolve(dirname(file), path)
      return target === CRM || target.startsWith(`${CRM}/`)
    })
}

function sharedFiles(): string[] {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.tsx?$/.test(path))
    .map((path) => join(SRC, path))
    .filter((path) => !path.startsWith(`${CRM}/`) && !ALLOWED.includes(relative(SRC, path)))
}

test('shared code does not import the CRM', () => {
  const found = Object.fromEntries(
    sharedFiles()
      .map((file) => [relative(SRC, file), crmImports(file, readFileSync(file, 'utf8'))] as const)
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
  expect(crmImports(join(SRC, 'components', 'Example.tsx'), example)).toEqual([
    '../crm/api',
    '../crm/pages/Deals',
    '../crm/lib/stages',
    '../crm/styles.css',
  ])
})

test('shared imports, and a folder whose name only starts with crm, are not caught', () => {
  const example = "import { api } from './api'\nimport x from './crmish/x'\nimport { useState } from 'react'"
  expect(crmImports(join(SRC, 'Example.tsx'), example)).toEqual([])
})
