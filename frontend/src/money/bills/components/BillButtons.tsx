import type { ReactNode } from 'react'
import type { Bill } from '../types'
import { BillDialog, PaidDialog } from './BillDialogs'

interface Props {
  bill: Bill
  setDialog: (dialog: ReactNode) => void
  markUnpaid: (bill: Bill) => void
  small?: boolean
}

/** An unpaid bill can be edited or marked paid. A paid one can only be marked unpaid. A bill is never deleted. */
export default function BillButtons({ bill, setDialog, markUnpaid, small }: Props) {
  const className = small ? 'btn small' : 'btn'
  const close = () => setDialog(null)
  if (bill.status === 'paid') {
    return (
      <button
        type="button"
        className={className}
        onClick={() => markUnpaid(bill)}
        aria-label={`Mark unpaid ${bill.number}`}
      >
        Mark unpaid
      </button>
    )
  }
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setDialog(<BillDialog bill={bill} onClose={close} />)}
        aria-label={`Edit ${bill.number}`}
      >
        Edit
      </button>
      <button
        type="button"
        className={className}
        onClick={() => setDialog(<PaidDialog bill={bill} onClose={close} />)}
        aria-label={`Mark paid ${bill.number}`}
      >
        Mark paid
      </button>
    </>
  )
}
