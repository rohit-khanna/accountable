import type { NavItem } from '../components/Layout'
import { DashboardIcon, DealIcon, OrganizationIcon, PersonIcon, PipelineIcon } from './components/Icons'

export const LINKS: NavItem[] = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon, end: true },
  { to: '/organizations', label: 'Organizations', Icon: OrganizationIcon, end: false },
  { to: '/contacts', label: 'Contacts', Icon: PersonIcon, end: false },
  { to: '/deals', label: 'Deals', Icon: DealIcon, end: false },
  { to: '/pipeline', label: 'Pipeline', Icon: PipelineIcon, end: false },
]
