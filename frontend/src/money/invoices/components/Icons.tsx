import { Icon, type IconProps } from '../../../components/Icons'

/** A page with lines and a corner folded, for the Invoices link. */
export const InvoiceIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M15 3v4h4M9 11h7M9 15h7M9 19h4" />
  </Icon>
)
