import { useQuery } from '@tanstack/react-query'
import { formatPrice } from '../../../lib/cents'
import { plural } from '../../../lib/format'
import { invoicesApi } from '../api'
import type { InvoiceDashboard } from '../types'

type GroupKey = InvoiceDashboard['groups'][number]['key']

// Sea Green, Marigold, Coral, Raspberry and deep Raspberry, from not yet due to over 90 days late.
const GROUPS: Record<GroupKey, { label: string; color: string }> = {
  not_due: { label: 'Not yet due', color: 'var(--green)' },
  days_1_30: { label: '1 to 30 days', color: 'var(--mari)' },
  days_31_60: { label: '31 to 60 days', color: 'var(--coral)' },
  days_61_90: { label: '61 to 90 days', color: 'var(--rasp)' },
  over_90: { label: 'Over 90 days', color: 'var(--rasp-d)' },
}

/** What customers owe, how much of it is overdue, and how late, in five groups by days past the due date. */
export default function OwedPanel() {
  const { data } = useQuery({ queryKey: ['invoices', 'dashboard'], queryFn: invoicesApi.dashboard })
  return (
    <section className="panel" aria-labelledby="owed-h">
      <h2 className="ph" id="owed-h">
        What customers owe
      </h2>
      {data && <Owed data={data} />}
    </section>
  )
}

function Owed({ data }: { data: InvoiceDashboard }) {
  if (data.owed_cents === 0) return <p className="fu-none">Nothing is owed.</p>
  return (
    <>
      <div className="owed-amount mono" data-testid="owed-total">
        {formatPrice(data.owed_cents)}
      </div>
      <p className="sub" data-testid="owed-overdue">
        {formatPrice(data.overdue_cents)} of it is overdue, on {plural(data.overdue_count, 'invoice')}
      </p>
      <div className="aging" role="img" aria-label={summary(data)}>
        {data.groups.map(
          (group) =>
            group.cents > 0 && (
              <div
                key={group.key}
                style={{ flexGrow: group.cents, background: GROUPS[group.key].color }}
                title={`${GROUPS[group.key].label}: ${formatPrice(group.cents)}`}
              />
            ),
        )}
      </div>
      <ul className="aging-legend">
        {data.groups.map((group) => (
          <li key={group.key} className="aging-group">
            <span>
              <i className="dot" style={{ background: GROUPS[group.key].color }} />
              {GROUPS[group.key].label}
            </span>
            <span className="mono">{formatPrice(group.cents)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function summary(data: InvoiceDashboard): string {
  const parts = data.groups.map((group) => `${GROUPS[group.key].label} ${formatPrice(group.cents)}`)
  return `What customers owe by days past the due date: ${parts.join(', ')}.`
}
