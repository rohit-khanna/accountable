import { STATUSES, stageInfo, statusLabel } from '../lib/stages'
import type { Stage, Status } from '../types'
import { CheckIcon, CrossIcon } from './Icons'

export function StageChip({ stage }: { stage: Stage }) {
  const info = stageInfo(stage)
  if (stage === 'won' || stage === 'lost') {
    return (
      <span className="chip neutral">
        {stage === 'won' ? <CheckIcon size={13} /> : <CrossIcon size={13} />}
        {info.label}
      </span>
    )
  }
  return (
    <span className="chip" style={{ background: info.tint, color: 'var(--ink)' }}>
      <span className="dot" style={{ background: info.color }} aria-hidden="true" />
      {info.label}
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
