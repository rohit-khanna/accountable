import type { Stage, Status } from '../types'

export interface StageInfo {
  id: Stage
  label: string
  probability: number
  color: string
  tint: string
}

export const STAGES: StageInfo[] = [
  {
    id: 'new',
    label: 'New',
    probability: 5,
    color: 'var(--stage-new)',
    tint: 'var(--tint-new)',
  },
  {
    id: 'qualified',
    label: 'Qualified',
    probability: 20,
    color: 'var(--stage-qualified)',
    tint: 'var(--tint-qualified)',
  },
  {
    id: 'proposal',
    label: 'Proposal',
    probability: 40,
    color: 'var(--stage-proposal)',
    tint: 'var(--tint-proposal)',
  },
  {
    id: 'negotiation',
    label: 'Negotiation',
    probability: 70,
    color: 'var(--stage-negotiation)',
    tint: 'var(--tint-negotiation)',
  },
  {
    id: 'won',
    label: 'Won',
    probability: 100,
    color: 'var(--stage-won)',
    tint: 'var(--neutral)',
  },
  {
    id: 'lost',
    label: 'Lost',
    probability: 0,
    color: 'var(--stage-lost)',
    tint: 'var(--neutral)',
  },
]

export const OPEN_STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation']

export const stageInfo = (stage: Stage): StageInfo => {
  const info = STAGES.find((s) => s.id === stage)
  if (!info) throw new Error(`Unknown stage: ${stage}`)
  return info
}
export const stageLabel = (stage: Stage) => stageInfo(stage).label
export const usualProbability = (stage: Stage) => stageInfo(stage).probability
export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage)

export type MoveKind = 'same' | 'move' | 'reopen' | 'refused'

/** Mirrors rules.move_kind on the backend, so the UI knows what to ask. */
export function moveKind(from: Stage, to: Stage): MoveKind {
  if (from === to) return 'same'
  if (isOpen(from)) return 'move'
  if (isOpen(to)) return 'reopen'
  return 'refused'
}

/** Stages a card's "Move to" menu offers. */
export function moveOptions(stage: Stage): Stage[] {
  return STAGES.map((s) => s.id).filter((s) => {
    const kind = moveKind(stage, s)
    return kind === 'move' || kind === 'reopen'
  })
}

/** Stages the deal form offers: all for a new or open deal; own stage and open ones for a closed deal. */
export function formStageOptions(current: Stage | null): Stage[] {
  if (current === null || isOpen(current)) return STAGES.map((s) => s.id)
  return [current, ...OPEN_STAGES]
}

export const STATUSES: { id: Status; label: string }[] = [
  { id: 'lead', label: 'Lead' },
  { id: 'qualified', label: 'Qualified' },
  { id: 'customer', label: 'Customer' },
]

export const statusLabel = (status: Status) => STATUSES.find((s) => s.id === status)?.label ?? status

/** Statuses a contact may be given: any for a new contact, the current and later ones otherwise. */
export function allowedStatuses(current: Status | null): Status[] {
  const ids = STATUSES.map((s) => s.id)
  return current === null ? ids : ids.slice(ids.indexOf(current))
}
