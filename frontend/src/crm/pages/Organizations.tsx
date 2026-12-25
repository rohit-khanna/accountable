import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useMemo, useState } from 'react'
import { Link } from 'react-router'
import DataTable, { type Column } from '../../components/DataTable'
import PageTitle from '../../components/PageTitle'
import { plural } from '../../lib/format'
import { api } from '../api'
import { DeleteDialog, OrganizationDialog, useLookups } from '../components/RecordDialogs'
import { ORGANIZATION_TYPES, typeLabel } from '../lib/organizations'
import type { Organization, OrganizationType } from '../types'

const item = (o: Organization) => (
  <>
    <Link to={`/organizations/${o.id}`}>{o.name}</Link>
    <span>{plural(o.open_deal_count, 'open deal')}</span>
    <span className="sub">{typeLabel(o.type)}</span>
    <span className="sub">{o.industry}</span>
    <span className="sub">{plural(o.contact_count, 'contact')}</span>
  </>
)

export default function Organizations() {
  const { data, isFetching } = useQuery({ queryKey: ['organizations'], queryFn: api.organizations })
  const { zones } = useLookups()
  const [type, setType] = useState<OrganizationType | 'all'>('all')
  const [dialog, setDialog] = useState<ReactNode>(null)
  const close = () => setDialog(null)
  const rows = (data ?? []).filter((o) => type === 'all' || o.type === type)

  const columns = useMemo((): Column<Organization>[] => {
    const zoneLabel = (name: string) => zones.find((z) => z.name === name)?.label ?? name
    return [
      {
        id: 'name',
        header: 'Name',
        value: (o) => o.name,
        cell: (o) => (
          <Link className="rec" to={`/organizations/${o.id}`}>
            {o.name}
          </Link>
        ),
      },
      { id: 'type', header: 'Type', value: (o) => typeLabel(o.type) },
      { id: 'industry', header: 'Industry', value: (o) => o.industry },
      { id: 'website', header: 'Website', value: (o) => o.website },
      { id: 'zone', header: 'Time zone', value: (o) => zoneLabel(o.time_zone) },
      { id: 'contacts', header: 'Contacts', value: (o) => o.contact_count, numeric: true },
      { id: 'deals', header: 'Open deals', value: (o) => o.open_deal_count, numeric: true },
    ]
  }, [zones])

  const filter = (
    <fieldset className="segmented" aria-label="Filter by type">
      {[{ id: 'all' as const, label: 'All' }, ...ORGANIZATION_TYPES].map((t) => (
        <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)}>
          {t.label}
        </button>
      ))}
    </fieldset>
  )

  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Organizations</PageTitle>
      </div>
      {data ? (
        <DataTable
          label="Organizations"
          rows={rows}
          columns={columns}
          item={item}
          tools={filter}
          addLabel="Add organization"
          rowName={(o) => o.name}
          onAdd={() => setDialog(<OrganizationDialog onClose={close} />)}
          onEdit={(o) => setDialog(<OrganizationDialog organization={o} onClose={close} />)}
          onDelete={(o) => setDialog(<DeleteDialog target={{ kind: 'organization', record: o }} onClose={close} />)}
        />
      ) : (
        <p className="loading">Loading organizations...</p>
      )}
      {dialog}
    </>
  )
}
