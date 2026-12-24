import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import DataTable, { type Column } from '../../components/DataTable'
import PageTitle from '../../components/PageTitle'
import { api } from '../api'
import { StatusChip } from '../components/Chips'
import { ContactDialog, DeleteDialog } from '../components/RecordDialogs'
import { STATUSES, statusLabel } from '../lib/stages'
import type { Contact, Status } from '../types'

const ORDER = { lead: 1, qualified: 2, customer: 3 }

const columns: Column<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (c) => c.name,
    cell: (c) => (
      <Link className="rec" to={`/contacts/${c.id}`}>
        {c.name}
      </Link>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    value: (c) => statusLabel(c.status),
    sortValue: (c) => ORDER[c.status],
    cell: (c) => <StatusChip status={c.status} />,
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (c) => c.organization_name,
    cell: (c) =>
      c.organization_id ? (
        <Link className="rec" to={`/organizations/${c.organization_id}`}>
          {c.organization_name}
        </Link>
      ) : null,
  },
  { id: 'job', header: 'Job title', value: (c) => c.job_title },
  { id: 'email', header: 'Email', value: (c) => c.email },
  { id: 'phone', header: 'Phone', value: (c) => c.phone },
]

const item = (c: Contact) => (
  <>
    <Link to={`/contacts/${c.id}`}>{c.name}</Link>
    <StatusChip status={c.status} />
    <span className="sub">{c.organization_name}</span>
    <span className="sub">{c.job_title}</span>
  </>
)

export default function Contacts() {
  const { data, isFetching } = useQuery({ queryKey: ['contacts'], queryFn: api.contacts })
  const [status, setStatus] = useState<Status | 'all'>('all')
  const [dialog, setDialog] = useState<ReactNode>(null)
  const close = () => setDialog(null)
  const rows = (data ?? []).filter((c) => status === 'all' || c.status === status)

  const filter = (
    <fieldset className="segmented" aria-label="Filter by status">
      {[{ id: 'all' as const, label: 'All' }, ...STATUSES].map((s) => (
        <button key={s.id} type="button" aria-pressed={status === s.id} onClick={() => setStatus(s.id)}>
          {s.label}
        </button>
      ))}
    </fieldset>
  )

  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Contacts</PageTitle>
      </div>
      {data ? (
        <DataTable
          label="Contacts"
          rows={rows}
          columns={columns}
          item={item}
          tools={filter}
          addLabel="Add contact"
          rowName={(c) => c.name}
          onAdd={() => setDialog(<ContactDialog onClose={close} />)}
          onEdit={(c) => setDialog(<ContactDialog contact={c} onClose={close} />)}
          onDelete={(c) => setDialog(<DeleteDialog target={{ kind: 'contact', record: c }} onClose={close} />)}
        />
      ) : (
        <p className="loading">Loading contacts...</p>
      )}
      {dialog}
    </>
  )
}
