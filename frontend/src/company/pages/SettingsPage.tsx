import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import PageTitle from '../../components/PageTitle'
import { usePanels } from '../../components/Panels'
import { useReadOnly } from '../../lib/session'
import { api } from '../api'
import SettingsForm, { SettingsDetails } from '../forms/SettingsForm'

export default function SettingsPage() {
  const { data, isError, isFetching } = useQuery({ queryKey: ['company-settings'], queryFn: api.settings })
  const [saved, setSaved] = useState(false)
  const { settingsPanels } = usePanels()
  const readOnly = useReadOnly()
  if (isError)
    return (
      <div className="panel empty">
        <strong>Could not load the settings</strong>Refresh the page to try again.
      </div>
    )
  if (!data) return <p className="loading">Loading...</p>
  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Settings</PageTitle>
      </div>
      <div className="stack">
        <section className="panel">
          <h2 className="ph">Company details</h2>
          {readOnly ? (
            <SettingsDetails settings={data} />
          ) : (
            // A new version draws a new form, filled from the saved settings.
            <SettingsForm key={data.version} settings={data} saved={saved} onSaved={() => setSaved(true)} />
          )}
        </section>
        {settingsPanels.map((Panel, i) => (
          // The list never changes while the app runs, so its order is a steady key.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <Panel key={i} />
        ))}
      </div>
    </>
  )
}
