import { formatPrice } from '../../lib/cents'

interface Props {
  paid: { paid_cents: number; owed_cents: number }
  className: string
}

/** How much of an invoice is paid, with what's paid and still owed under the bar. */
export default function PaidBar({ paid, className }: Props) {
  const total = paid.paid_cents + paid.owed_cents
  const share = total ? (paid.paid_cents / total) * 100 : 0
  return (
    <div className={`paid-bar ${className}`}>
      <div
        className="paid-track"
        role="progressbar"
        aria-label="Paid"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share)}
      >
        <div className="paid-fill" style={{ width: `${share}%` }} />
      </div>
      <div className="paid-text">
        <span>
          Paid <b className="mono">{formatPrice(paid.paid_cents)}</b>
        </span>
        <span>
          Still owed <b className="mono">{formatPrice(paid.owed_cents)}</b>
        </span>
      </div>
    </div>
  )
}
