import { formatPrice } from '../../lib/cents'
import type { MoneyDocument } from '../types'
import '../../styles/document.css'

/** A quote or invoice as the customer sees it, drawn from the same description as its PDF.
 * React writes every value as text, so markup typed into the document shows as typed. */
export default function DocumentPreview({ document: doc }: { document: MoneyDocument }) {
  const { company, customer, totals } = doc
  const contact = [company.email, company.phone].filter(Boolean).join(' · ')
  return (
    <article className={`doc doc-${doc.style.design}`} aria-label={`${doc.kind} ${doc.number ?? 'draft'}`}>
      <header className="doc-head">
        <div>
          <div className="doc-company">{company.name}</div>
          {company.address && <div className="doc-address">{company.address}</div>}
          {contact && <div className="doc-address">{contact}</div>}
        </div>
        <div className="doc-title">
          <div className="doc-kind">{doc.kind}</div>
          {doc.number && <div className="doc-number mono">{doc.number}</div>}
        </div>
      </header>
      <div className="doc-meta">
        <div>
          <div className="doc-label">For</div>
          <strong>{customer.name}</strong>
          {customer.detail && <div>{customer.detail}</div>}
        </div>
        {doc.dates.map((date) => (
          <div key={date.label}>
            <div className="doc-label">{date.label}</div>
            <span className="mono">{date.value}</span>
          </div>
        ))}
      </div>
      <table className="doc-lines">
        <thead>
          <tr>
            <th>Item</th>
            <th className="r">Qty</th>
            <th className="r">Unit price</th>
            <th className="r">Amount</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((line, i) => (
            // Lines have no id of their own until they are saved, and their order is their identity here.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <tr key={i}>
              <td>
                {line.name}
                {line.description && <div className="doc-desc">{line.description}</div>}
              </td>
              <td className="r mono">{line.quantity}</td>
              <td className="r mono">{formatPrice(line.unit_price_cents)}</td>
              <td className="r mono">{formatPrice(line.amount_cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* The stamp sits left of the totals, where it never covers any text. */}
      <div className="doc-end">
        {doc.mark && <div className="doc-mark">{doc.mark}</div>}
        <div className="doc-totals">
          <div>
            <span>Subtotal</span>
            <span className="mono">{formatPrice(totals.subtotal_cents)}</span>
          </div>
          {totals.tax_text && (
            <div>
              <span>{totals.tax_text}</span>
              <span className="mono">{formatPrice(totals.tax_cents)}</span>
            </div>
          )}
          <div className="doc-grand">
            <span>Total</span>
            <span className="mono">{formatPrice(totals.total_cents)}</span>
          </div>
          {doc.paid && (
            <>
              <div>
                <span>Paid</span>
                <span className="mono">{formatPrice(doc.paid.paid_cents)}</span>
              </div>
              <div className="doc-grand">
                <span>Still owed</span>
                <span className="mono">{formatPrice(doc.paid.owed_cents)}</span>
              </div>
            </>
          )}
        </div>
      </div>
      {doc.footer && <footer className="doc-foot">{doc.footer}</footer>}
    </article>
  )
}
