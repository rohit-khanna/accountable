import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeCompanySettings, Reply, renderApp } from '../../test-utils'
import { makeDocument } from '../invoices/test-data'
import { EXAMPLE_ACCENT } from '../lib/contrast'
import type { DocumentStyleSettings } from '../types'

afterEach(() => vi.unstubAllGlobals())

function makeStyle(fields: Partial<DocumentStyleSettings> = {}): DocumentStyleSettings {
  return {
    id: 1,
    design: 'classic',
    accent: EXAMPLE_ACCENT,
    logo: null,
    has_logo: false,
    version: 4,
    changed_at: '2026-12-10T20:15:00Z',
    changed_by: 'nina@acme.com',
    added_by: 'nina@acme.com',
    ...fields,
  }
}

async function open(routes = {}) {
  const api = fakeApi({
    'GET /company-settings': makeCompanySettings(),
    'GET /money/document-style': makeStyle(),
    'GET /money/document-style/sample': makeDocument({ mark: 'PART PAID' }),
    ...routes,
  })
  const { user } = renderApp('/settings')
  const panel = await screen.findByRole('region', { name: 'Documents' })
  await within(panel).findByRole('article')
  return { api, user, panel: within(panel) }
}

test('the sample changes as soon as a design or color is chosen, before saving', async () => {
  const { user, panel } = await open()
  expect(panel.getByRole('article')).toHaveClass('doc-classic')
  await user.click(panel.getByRole('radio', { name: 'Bold' }))
  expect(panel.getByRole('article')).toHaveClass('doc-bold')
  const color = panel.getByRole('textbox', { name: /Accent color/ })
  await user.clear(color)
  await user.type(color, '#0D6E8F')
  expect(panel.getByRole('article').style.getPropertyValue('--doc-accent')).toBe('#0D6E8F')
  expect(panel.getByTestId('contrast-hint')).toHaveTextContent('Contrast against white: 5.7 to 1.')
})

test('a color with too little contrast shows the message and is not sent', async () => {
  const { api, user, panel } = await open()
  const color = panel.getByRole('textbox', { name: /Accent color/ })
  await user.clear(color)
  await user.type(color, '#06D6A0')
  await user.click(panel.getByRole('button', { name: 'Save' }))
  expect(await panel.findByText(/contrast of at least 4.5 to 1 against white/)).toBeInTheDocument()
  expect(api.sent('PUT', '/money/document-style')).toHaveLength(0)
})

test('a refused logo shows the backend message beside the field', async () => {
  const { api, user, panel } = await open({
    'PUT /money/document-style': new Reply(422, { detail: 'Upload a PNG or JPEG file.', field: 'logo' }),
  })
  const file = new File(['not an image'], 'logo.png', { type: 'image/png' })
  await user.upload(panel.getByLabelText('Logo'), file)
  await user.click(panel.getByRole('button', { name: 'Save' }))
  expect(await panel.findByText('Upload a PNG or JPEG file.')).toBeInTheDocument()
  const sent = api.sent('PUT', '/money/document-style')[0].body as { logo: string; version: number }
  expect(atob(sent.logo)).toBe('not an image')
  expect(sent.version).toBe(4)
})

test('Remove takes the logo off, and the save says so', async () => {
  const { api, user, panel } = await open({
    'GET /money/document-style': makeStyle({ has_logo: true, logo: '4' }),
    'GET /money/document-style/logo': {},
    'PUT /money/document-style': makeStyle({ version: 5 }),
  })
  await user.click(panel.getByRole('button', { name: 'Remove' }))
  await user.click(panel.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(api.sent('PUT', '/money/document-style')).toHaveLength(1))
  expect(api.sent('PUT', '/money/document-style')[0].body).toEqual({
    design: 'classic',
    accent: EXAMPLE_ACCENT,
    logo: null,
    version: 4,
  })
})
