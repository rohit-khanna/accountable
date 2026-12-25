import { Icon, type IconProps } from '../../../components/Icons'

/** A sheet of paper with a folded corner and lines, for Bills in the Money menu. */
export const BillIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 3h9l3 3v15H6z" />
    <path d="M9 10h6M9 14h6M9 18h3" />
  </Icon>
)
