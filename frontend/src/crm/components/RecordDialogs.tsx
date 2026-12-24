import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import ConfirmDialog from '../../components/ConfirmDialog'
import FormDialog, { useReturnFocus } from '../../components/FormDialog'
import { formatDate, plural, toLocalInput } from '../../lib/format'
import { useRefresh, useSave } from '../../lib/save'
import { api } from '../api'
import ActivityForm from '../forms/ActivityForm'
import ContactForm from '../forms/ContactForm'
import DealForm from '../forms/DealForm'
import OrganizationForm from '../forms/OrganizationForm'
import type { Contact, Deal, Entry, Organization, Stage } from '../types'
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

export function OrganizationDialog({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const { zones } = useLookups()
  const { record, formKey, save, conflict } = useSave(organization, onClose)
  return (
    <FormDialog open title={record ? `Edit ${record.name}` : 'Add organization'} onClose={onClose} conflict={conflict}>
      <OrganizationForm
        key={formKey}
        organization={record}
        zones={zones}
        onCancel={onClose}
        save={(input) =>
          save((version) =>
            record ? api.updateOrganization(record.id, input, version) : api.createOrganization(input),
          )
        }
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
  const { record, formKey, save, conflict } = useSave(contact, onClose)
  return (
    <FormDialog open title={record ? `Edit ${record.name}` : 'Add contact'} onClose={onClose} conflict={conflict}>
      <ContactForm
        key={formKey}
        contact={record}
        organizations={organizations}
        organizationId={organizationId}
        onCancel={onClose}
        save={(input) =>
          save((version) => (record ? api.updateContact(record.id, input, version) : api.createContact(input)))
        }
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
  const { record, formKey, save, conflict } = useSave(deal, onClose)
  return (
    <FormDialog open title={record ? `Edit ${record.name}` : 'Add deal'} onClose={onClose} conflict={conflict}>
      <DealForm
        key={formKey}
        deal={record}
        stage={stage}
        organizationId={organizationId}
        mainContactId={mainContactId}
        organizations={organizations}
        contacts={contacts}
        onCancel={onClose}
        save={(input) =>
          save((version) => (record ? api.updateDeal(record.id, input, version) : api.createDeal(input)))
        }
        reopen={
          record &&
          (async (to, input) => {
            const created = await api.reopenDeal(record.id, to, input)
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
  const { record, formKey, save, conflict } = useSave(activity, onClose)
  return (
    <FormDialog open title={record ? 'Edit activity' : 'Log activity'} onClose={onClose} conflict={conflict}>
      <ActivityForm
        key={formKey}
        target={target}
        activity={record}
        onCancel={onClose}
        save={(input) =>
          save((version) => (record ? api.updateActivity(record.id, input, version) : api.createActivity(input)))
        }
      />
    </FormDialog>
  )
}

export type DeleteTarget =
  | { kind: 'organization'; record: Organization }
  | { kind: 'contact'; record: Contact }
  | { kind: 'deal'; record: Deal }
  | { kind: 'activity'; record: Entry }

/** What the delete dialog is told: counts of linked records, and why it can't be deleted, if another area stops it. */
interface DeletePreview {
  counts: Record<string, number>
  blocked?: string
}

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

type PreviewReply = { blocked?: string } & { [count: string]: number | string | undefined }

function loadPreview({ kind, record }: DeleteTarget): Promise<PreviewReply> {
  if (kind === 'organization') return api.organizationPreview(record.id)
  if (kind === 'contact') return api.contactPreview(record.id)
  if (kind === 'deal') return api.dealPreview(record.id)
  return Promise.resolve({})
}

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
    queryFn: async (): Promise<DeletePreview> => {
      const { blocked, ...counts } = await loadPreview(target)
      // Every field but blocked is a count.
      return { counts: counts as Record<string, number>, blocked }
    },
    gcTime: 0,
  })
  return (
    <ConfirmDialog
      open
      danger
      title={deleteTitle(target)}
      description={deleteText(target, preview.data?.counts)}
      blocked={preview.data?.blocked}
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
