import type { CSSProperties } from 'react'
import { formatPrice } from '../../lib/cents'
import type { MoneyDocument } from '../types'
import PaidBar from './PaidBar'
import { useLogo } from './useLogo'
import '../../styles/document.css'

// The marks look the same in every design: paid in dark Sea Green, part paid in grey, the rest in Raspberry.
const MARK_TONES: Record<string, string> = { PAID: 'good', 'PART PAID': 'grey' }

interface Props {
  document: MoneyDocument
  /** A logo not saved yet, such as one just picked in the Documents panel, shown instead of the saved one. */
  logoUrl?: string | null
}

/** A quote or invoice as the customer sees it, drawn from the same description as its PDF, in its design, accent
 * color and logo. React writes every value as text, so markup typed into the document shows as typed. */
export default function DocumentPreview({ document: doc, logoUrl }: Props) {
  const { company, customer, totals, style } = doc
  const savedLogo = useLogo(logoUrl === undefined ? style.logo : null)
  const logo = logoUrl === undefined ? savedLogo : logoUrl
  const contact = [company.email, company.phone].filter(Boolean).join(' · ')
  return (
    <article
      className={`doc doc-${style.design}`}
      style={{ '--doc-accent': style.accent } as CSSProperties}
      aria-label={`${doc.kind} ${doc.number ?? 'draft'}`}
    >
      <header className="doc-head">
        <div className="doc-from">
          {logo && <img className="doc-logo" src={logo} alt={`${company.name} logo`} />}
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
        {doc.mark && <div className={`doc-mark ${MARK_TONES[doc.mark] ?? ''}`}>{doc.mark}</div>}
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
        </div>
      </div>
      {doc.paid && <PaidBar className="doc-paid" paid={doc.paid} />}
      {doc.footer && <footer className="doc-foot">{doc.footer}</footer>}
    </article>
  )
}
