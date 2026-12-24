import { formatPrice } from '../../lib/cents'

export interface StripTotal {
  label: string
  cents: number
  /** A short note under the amount, such as "4 quotes". */
  note?: string
}

/** The totals above a list, such as the value of the quotes in each status. The backend works them out. */
export default function TotalsStrip({ totals, label }: { totals: StripTotal[]; label: string }) {
  return (
    <section className="panel totals-strip" aria-label={label}>
      {totals.map((total) => (
        <div key={total.label} className="totals-item">
          <div className="totals-label">{total.label}</div>
          <div className="totals-value mono">{formatPrice(total.cents)}</div>
          {total.note && <div className="totals-note">{total.note}</div>}
        </div>
      ))}
    </section>
  )
}
