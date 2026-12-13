import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api } from '../api'
import ActivityForm from '../forms/ActivityForm'
import ContactForm from '../forms/ContactForm'
import DealForm from '../forms/DealForm'
import OrganizationForm from '../forms/OrganizationForm'
import { formatDate, plural, toLocalInput } from '../lib/format'
import type { Contact, Deal, Entry, Organization, Stage } from '../types'
import ConfirmDialog from './ConfirmDialog'
import FormDialog, { useReturnFocus } from './FormDialog'
import { kindLabel } from './Icons'

export function useLookups() {
  const organizations = useQuery({ queryKey: ['organizations'], queryFn: api.organizations })
  const contacts = useQuery({ queryKey: ['contacts'], queryFn: api.contacts })
  const zones = useQuery({ queryKey: ['time-zones'], queryFn: api.timeZones, staleTime: Infinity })
  return {
    organizations: organizations.data ?? [],
    contacts: contacts.data ?? [],
    zones: zones.data?.zones ?? [],
  }
}

/** After any change, every list and page is loaded again. */
export function useRefresh() {
  const client = useQueryClient()
  return () => client.invalidateQueries()
}

export function OrganizationDialog({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const { zones } = useLookups()
  const refresh = useRefresh()
  return (
    <FormDialog open title={organization ? `Edit ${organization.name}` : 'Add organization'} onClose={onClose}>
      <OrganizationForm
        organization={organization}
        zones={zones}
        onCancel={onClose}
        save={async (input) => {
          if (organization) await api.updateOrganization(organization.id, input)
          else await api.createOrganization(input)
          await refresh()
          onClose()
        }}
      />
    </FormDialog>
  )
}

export function ContactDialog({
  contact,
  organizationId,
  onClose,
}: {
  contact?: Contact
  organizationId?: number
  onClose: () => void
}) {
  const { organizations } = useLookups()
  const refresh = useRefresh()
  return (
    <FormDialog open title={contact ? `Edit ${contact.name}` : 'Add contact'} onClose={onClose}>
      <ContactForm
        contact={contact}
        organizations={organizations}
        organizationId={organizationId}
        onCancel={onClose}
        save={async (input) => {
          if (contact) await api.updateContact(contact.id, input)
          else await api.createContact(input)
          await refresh()
          onClose()
        }}
      />
    </FormDialog>
  )
}

export function DealDialog({
  deal,
  stage,
  organizationId,
  mainContactId,
  onClose,
}: {
  deal?: Deal
  stage?: Stage
  organizationId?: number
  mainContactId?: number
  onClose: () => void
}) {
  const { organizations, contacts } = useLookups()
  const refresh = useRefresh()
  const navigate = useNavigate()
  return (
    <FormDialog open title={deal ? `Edit ${deal.name}` : 'Add deal'} onClose={onClose}>
      <DealForm
        deal={deal}
        stage={stage}
        organizationId={organizationId}
        mainContactId={mainContactId}
        organizations={organizations}
        contacts={contacts}
        onCancel={onClose}
        save={async (input) => {
          if (deal) await api.updateDeal(deal.id, input)
          else await api.createDeal(input)
          await refresh()
          onClose()
        }}
        reopen={
          deal &&
          (async (to, input) => {
            const created = await api.reopenDeal(deal.id, to, input)
            await refresh()
            onClose()
            navigate(`/deals/${created.id}`)
          })
        }
      />
    </FormDialog>
  )
}

export function ActivityDialog({
  target,
  activity,
  onClose,
}: {
  target: { contact_id: number | null; deal_id: number | null; time_zone: string }
  activity?: Entry
  onClose: () => void
}) {
  const refresh = useRefresh()
  return (
    <FormDialog open title={activity ? 'Edit activity' : 'Log activity'} onClose={onClose}>
      <ActivityForm
        target={target}
        activity={activity}
        onCancel={onClose}
        save={async (input) => {
          if (activity) await api.updateActivity(activity.id, input)
          else await api.createActivity(input)
          await refresh()
          onClose()
        }}
      />
    </FormDialog>
  )
}

export type DeleteTarget =
  | { kind: 'organization'; record: Organization }
  | { kind: 'contact'; record: Contact }
  | { kind: 'deal'; record: Deal }
  | { kind: 'activity'; record: Entry }

function deleteText(target: DeleteTarget, preview: Record<string, number> | undefined): string {
  if (target.kind === 'activity') return 'This activity is deleted for good.'
  if (!preview) return 'Checking what is linked to it...'
  if (target.kind === 'organization') return organizationDeleteText(preview)
  if (target.kind === 'contact') return contactDeleteText(preview)
  return dealDeleteText(preview)
}

function organizationDeleteText(preview: Record<string, number>): string {
  const contacts = preview.contacts
    ? `Its ${plural(preview.contacts, 'contact')} ${preview.contacts === 1 ? 'stays' : 'stay'} but ${preview.contacts === 1 ? 'loses its' : 'lose their'} organization.`
    : 'It has no contacts.'
  const deals = preview.deals
    ? `Its ${plural(preview.deals, 'deal')} and their ${plural(preview.activities, 'activity', 'activities')} are deleted.`
    : 'It has no deals.'
  return `${contacts} ${deals}`
}

function contactDeleteText(preview: Record<string, number>): string {
  const deals = preview.deals
    ? `${plural(preview.deals, 'deal')} ${preview.deals === 1 ? 'stays' : 'stay'}, with no main contact.`
    : 'They are not the main contact on any deal.'
  return `${deals} Their ${plural(preview.activities, 'activity', 'activities')} ${preview.activities === 1 ? 'is' : 'are'} deleted.`
}

function dealDeleteText(preview: Record<string, number>): string {
  const acts = `Its ${plural(preview.activities, 'activity', 'activities')} ${preview.activities === 1 ? 'is' : 'are'} deleted.`
  const reopened = preview.reopened
    ? ` ${plural(preview.reopened, 'deal')} reopened from it ${preview.reopened === 1 ? 'stays and loses its' : 'stay and lose their'} link.`
    : ''
  return acts + reopened
}

function deleteTitle(target: DeleteTarget): string {
  if (target.kind !== 'activity') return `Delete ${target.record.name}?`
  const e = target.record
  return `Delete this ${kindLabel(e.kind).toLowerCase()} from ${formatDate(localDay(e), e.time_zone)}?`
}

/** The day an entry happened, in its zone ("2026-12-10"). */
const localDay = (e: Entry) => toLocalInput(e.happened_at, e.time_zone).slice(0, 10)

/** Asks before a delete and says what happens to linked records, with counts. */
export function DeleteDialog({
  target,
  onClose,
  onDeleted,
}: {
  target: DeleteTarget
  onClose: () => void
  onDeleted?: () => void
}) {
  const refresh = useRefresh()
  useReturnFocus()
  const { kind, record } = target
  const preview = useQuery({
    queryKey: ['delete-preview', kind, record.id],
    queryFn: (): Promise<Record<string, number>> =>
      kind === 'organization'
        ? api.organizationPreview(record.id)
        : kind === 'contact'
          ? api.contactPreview(record.id)
          : kind === 'deal'
            ? api.dealPreview(record.id)
            : Promise.resolve({}),
    gcTime: 0,
  })
  return (
    <ConfirmDialog
      open
      danger
      title={deleteTitle(target)}
      description={deleteText(target, preview.data)}
      confirmLabel="Delete"
      onCancel={onClose}
      onConfirm={async () => {
        if (kind === 'organization') await api.deleteOrganization(record.id)
        else if (kind === 'contact') await api.deleteContact(record.id)
        else if (kind === 'deal') await api.deleteDeal(record.id)
        else await api.deleteActivity(record.id)
        onClose()
        onDeleted?.()
        await refresh()
      }}
    />
  )
}
