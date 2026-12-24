import { CheckIcon, CrossIcon } from '../../components/Icons'
import { STATUSES, stageLabel, statusLabel } from '../lib/stages'
import type { Stage, Status } from '../types'

export function StageChip({ stage }: { stage: Stage }) {
  return (
    <span className={`chip stage chip-${stage}`}>
      {stage === 'won' && <CheckIcon size={13} />}
      {stage === 'lost' && <CrossIcon size={13} />}
      {stageLabel(stage)}
    </span>
  )
}

export function StatusChip({ status }: { status: Status }) {
  const level = STATUSES.findIndex((s) => s.id === status) + 1
  return (
    <span className="chip neutral">
      <span className="dots" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`dot${n <= level ? ' on' : ''}`} />
        ))}
      </span>
      {statusLabel(status)}
    </span>
  )
}

export const LateChip = () => <span className="chip alert">Late</span>
export const OverdueChip = () => <span className="chip alert">Overdue</span>

export function DaysInStageChip({ days }: { days: number }) {
  return <span className="chip neutral">{days === 1 ? '1 day in stage' : `${days} days in stage`}</span>
}
