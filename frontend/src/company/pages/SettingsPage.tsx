import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import PageTitle from '../../components/PageTitle'
import { api } from '../api'
import SettingsForm from '../forms/SettingsForm'

export default function SettingsPage() {
  const { data, isError, isFetching } = useQuery({ queryKey: ['company-settings'], queryFn: api.settings })
  const [saved, setSaved] = useState(false)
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
      <section className="panel">
        <h2 className="ph">Company details</h2>
        {/* A new version draws a new form, filled from the saved settings. */}
        <SettingsForm key={data.version} settings={data} saved={saved} onSaved={() => setSaved(true)} />
      </section>
    </>
  )
}
