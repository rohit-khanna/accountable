import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import DataTable, { type Column } from '../../components/DataTable'
import PageTitle from '../../components/PageTitle'
import { formatDate, money } from '../../lib/format'
import { api } from '../api'
import { LateChip, StageChip } from '../components/Chips'
import { closeText } from '../components/DealCard'
import { DealDialog, DeleteDialog } from '../components/RecordDialogs'
import { STAGES, stageLabel } from '../lib/stages'
import type { Deal } from '../types'

const columns: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (d) => d.name,
    cell: (d) => (
      <Link className="rec" to={`/deals/${d.id}`}>
        {d.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (d) => d.organization_name,
    cell: (d) => (
      <Link className="rec" to={`/organizations/${d.organization_id}`}>
        {d.organization_name}
      </Link>
    ),
  },
  {
    id: 'stage',
    header: 'Stage',
    value: (d) => stageLabel(d.stage),
    sortValue: (d) => STAGES.findIndex((s) => s.id === d.stage),
    cell: (d) => <StageChip stage={d.stage} />,
  },
  {
    id: 'value',
    header: 'Value',
    value: (d) => d.value,
    numeric: true,
    cell: (d) => money(d.value),
  },
  {
    id: 'probability',
    header: 'Probability',
    value: (d) => d.probability,
    numeric: true,
    cell: (d) => `${d.probability}%`,
  },
  {
    id: 'expected',
    header: 'Expected revenue',
    value: (d) => d.expected_revenue,
    numeric: true,
    cell: (d) => money(d.expected_revenue),
  },
  {
    id: 'planned',
    header: 'Planned close date',
    value: (d) => d.planned_close_date,
    searchable: false,
    cell: (d) => (
      <span className="with-tag">
        {formatDate(d.planned_close_date, d.time_zone)}
        {d.late && <LateChip />}
      </span>
    ),
  },
  {
    id: 'contact',
    header: 'Main contact',
    value: (d) => d.main_contact_name,
    cell: (d) =>
      d.main_contact_id ? (
        <Link className="rec" to={`/contacts/${d.main_contact_id}`}>
          {d.main_contact_name}
        </Link>
      ) : null,
  },
]

const item = (d: Deal) => (
  <>
    <Link to={`/deals/${d.id}`}>{d.name}</Link>
    <b className="mono">{money(d.value)}</b>
    <span className="sub">{d.organization_name}</span>
    <StageChip stage={d.stage} />
    <span className="sub">{closeText(d)}</span>
    {d.late && <LateChip />}
  </>
)

export default function Deals() {
  const { data, isFetching } = useQuery({ queryKey: ['deals'], queryFn: api.deals })
  const [dialog, setDialog] = useState<ReactNode>(null)
  const close = () => setDialog(null)
  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Deals</PageTitle>
      </div>
      {data ? (
        <DataTable
          label="Deals"
          rows={data}
          columns={columns}
          item={item}
          addLabel="Add deal"
          rowName={(d) => d.name}
          onAdd={() => setDialog(<DealDialog onClose={close} />)}
          onEdit={(d) => setDialog(<DealDialog deal={d} onClose={close} />)}
          onDelete={(d) => setDialog(<DeleteDialog target={{ kind: 'deal', record: d }} onClose={close} />)}
        />
      ) : (
        <p className="loading">Loading deals...</p>
      )}
      {dialog}
    </>
  )
}
