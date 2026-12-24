import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { MoreIcon } from '../../components/Icons'
import { formatDate, money, plural, toLocalInput } from '../../lib/format'
import { isOpen, moveOptions, stageLabel } from '../lib/stages'
import type { Deal, Stage } from '../types'
import { DaysInStageChip, LateChip, OverdueChip } from './Chips'
import { kindLabel, PersonIcon } from './Icons'

/** When an open deal is due to close, or when a closed one did. */
export function closeText(deal: Deal): string {
  if (!isOpen(deal.stage)) return `Closed ${formatDate(deal.actual_close_date, deal.time_zone)}`
  return deal.planned_close_date ? `Close ${formatDate(deal.planned_close_date, deal.time_zone)}` : 'No close date'
}

/** The "Move to" menu: the stages a deal can move to. */
export function MoveMenu({
  deal,
  onMove,
  className,
  label,
  children,
}: {
  deal: Deal
  onMove: (deal: Deal, stage: Stage) => void
  className: string
  /** Names the button when it shows only an icon. */
  label?: string
  children: ReactNode
}) {
  return (
    <Menu.Root>
      <Menu.Trigger className={className} aria-label={label}>
        {children}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="end" sideOffset={4}>
          <Menu.Label className="menu-label">Move to</Menu.Label>
          {moveOptions(deal.stage).map((s) => (
            <Menu.Item key={s} className="menu-item" onSelect={() => onMove(deal, s)}>
              {stageLabel(s)}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** What a pipeline card says. With `onMove`, it has the menu that changes its stage. */
export function CardBody({
  deal,
  overlay,
  onMove,
}: {
  deal: Deal
  overlay?: boolean
  onMove?: (deal: Deal, stage: Stage) => void
}) {
  const open = isOpen(deal.stage)
  const body = (
    <>
      <div className="c-top">
        <Link to={`/deals/${deal.id}`} className="c-name">
          {deal.name}
        </Link>
        {onMove && (
          <MoveMenu deal={deal} onMove={onMove} className="c-menu" label={`Move ${deal.name} to another stage`}>
            <MoreIcon size={18} />
          </MoveMenu>
        )}
      </div>
      <Link to={`/organizations/${deal.organization_id}`} className="c-org">
        {deal.organization_name}
      </Link>
      <div className="c-figs">
        <span className="c-val">{money(deal.value)}</span>
        <span className="c-prob">{deal.probability}%</span>
      </div>
      <div className="c-date">{closeText(deal)}</div>
      {open && (
        <div className="c-row">
          {deal.days_in_stage !== null && <DaysInStageChip days={deal.days_in_stage} />}
          {deal.late && <LateChip />}
        </div>
      )}
      <div className="c-who">
        <PersonIcon size={14} />
        {deal.main_contact_id ? (
          <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>
        ) : (
          <span className="none">No main contact</span>
        )}
      </div>
      {deal.reopened_from_id && (
        <div className="c-re">
          Reopened from <Link to={`/deals/${deal.reopened_from_id}`}>{deal.reopened_from_name}</Link>
        </div>
      )}
    </>
  )
  return overlay ? <div className="card overlay-card">{body}</div> : body
}

/** The facts behind a card: shown beside it on hover, or under "Details" on small screens. */
export function DealFacts({ deal }: { deal: Deal }) {
  return (
    <dl>
      <div className="pr">
        <dt>Expected revenue</dt>
        <dd>
          <span className="mono">{money(deal.expected_revenue)}</span>
          <span className="pm">
            {money(deal.value)} at {deal.probability}%
          </span>
        </dd>
      </div>
      <div className="pr">
        <dt>Main contact</dt>
        <dd>
          {deal.main_contact_name ?? <span className="pm">None</span>}
          {deal.main_contact_job_title && <span className="pm">{deal.main_contact_job_title}</span>}
        </dd>
      </div>
      <div className="pr">
        <dt>Last activity</dt>
        <dd>
          {deal.last_activity ? (
            `${kindLabel(deal.last_activity.kind)}, ${formatDate(toLocalInput(deal.last_activity.happened_at, deal.time_zone).slice(0, 10), deal.time_zone)}`
          ) : (
            <span className="pm">None yet</span>
          )}
        </dd>
      </div>
      {isOpen(deal.stage) ? (
        <div className="pr">
          <dt>Next follow-up</dt>
          <dd>
            {deal.next_follow_up ? (
              <>
                {deal.next_follow_up.description}
                <span className="pm">{formatDate(deal.next_follow_up.date, deal.time_zone)}</span>
                {deal.next_follow_up.overdue && (
                  <span style={{ display: 'block', marginTop: 4 }}>
                    <OverdueChip />
                  </span>
                )}
              </>
            ) : (
              <span className="pm">None set</span>
            )}
          </dd>
        </div>
      ) : (
        <div className="pr">
          <dt>Time to close</dt>
          <dd>
            {deal.days_to_close !== null ? plural(deal.days_to_close, 'day') : <span className="pm">Not known</span>}
          </dd>
        </div>
      )}
    </dl>
  )
}
