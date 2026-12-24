import { edit, get } from '../api'
import type { CompanySettings, CompanySettingsInput } from './types'

export const api = {
  settings: () => get<CompanySettings>('/company-settings'),
  updateSettings: (body: CompanySettingsInput, version: number | null) =>
    edit<CompanySettings>('/company-settings', body, version),
}
