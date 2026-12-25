import { Icon, type IconProps } from '../../components/Icons'

/** A page with lines and a price tag corner, for quotes. */
export const QuoteIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M15 3v4h4M9 11h7M9 15h7M9 19h4" />
  </Icon>
)

/** A banknote, for the Money menu. */
export const MoneyIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6 9.5v5M18 9.5v5" />
  </Icon>
)
