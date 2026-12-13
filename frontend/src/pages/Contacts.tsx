import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { StatusChip } from '../components/Chips'
import DataTable, { type Column } from '../components/DataTable'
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

export default function Contacts() {
  const { data } = useQuery({ queryKey: ['contacts'], queryFn: api.contacts })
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
        <h1>Contacts</h1>
      </div>
      {data ? (
        <DataTable
          label="Contacts"
          rows={rows}
          columns={columns}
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
