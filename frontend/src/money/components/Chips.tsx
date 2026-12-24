/** Every status a quote, invoice or bill can show. */
export type MoneyStatus =
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'issued'
  | 'part_paid'
  | 'paid'
  | 'overdue'
  | 'void'
  | 'unpaid'

// Each status uses a color pair the contrast check already covers (see tokens.test.ts).
const STATUS_CHIPS: Record<MoneyStatus, { label: string; tone: string }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'info' },
  accepted: { label: 'Accepted', tone: 'good' },
  declined: { label: 'Declined', tone: 'closed' },
  expired: { label: 'Expired', tone: 'alert' },
  issued: { label: 'Issued', tone: 'due' },
  part_paid: { label: 'Part paid', tone: 'part' },
  paid: { label: 'Paid', tone: 'good' },
  overdue: { label: 'Overdue', tone: 'alert' },
  void: { label: 'Void', tone: 'closed' },
  unpaid: { label: 'Unpaid', tone: 'due' },
}

export function MoneyStatusChip({ status }: { status: MoneyStatus }) {
  const { label, tone } = STATUS_CHIPS[status]
  return <span className={`chip ${tone}`}>{label}</span>
}
