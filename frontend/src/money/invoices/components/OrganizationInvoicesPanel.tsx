import { useQuery } from '@tanstack/react-query'
import type { OrganizationPanelProps } from '../../../components/Panels'
import { invoicesApi } from '../api'
import InvoicesTable from './InvoicesTable'

/** The invoices of all an organization's deals. Hidden while there are none. */
export default function OrganizationInvoicesPanel({ organization }: OrganizationPanelProps) {
  const { data } = useQuery({
    queryKey: ['invoices', 'organization', organization.id],
    queryFn: () => invoicesApi.forOrganization(organization.id),
  })
  if (!data || data.invoices.length === 0) return null
  return (
    <section className="panel" aria-labelledby="org-invoices-h">
      <h2 className="ph" id="org-invoices-h">
        Invoices
      </h2>
      <InvoicesTable invoices={data.invoices} showDeal />
    </section>
  )
}
