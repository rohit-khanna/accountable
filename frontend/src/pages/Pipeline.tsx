import {
  closestCorners,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  PointerSensor,
  type UniqueIdentifier,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { DaysInStageChip, LateChip, OverdueChip } from '../components/Chips'
import ConfirmDialog from '../components/ConfirmDialog'
import { CheckIcon, CrossIcon, kindLabel, MoreIcon, PersonIcon, PlusIcon } from '../components/Icons'
import { DealDialog } from '../components/RecordDialogs'
import { formatDate, money, plural, toLocalInput } from '../lib/format'
import { isOpen, moveKind, moveOptions, STAGES, stageInfo, stageLabel, usualProbability } from '../lib/stages'
import type { Deal, Stage } from '../types'

type Columns = Record<Stage, number[]>

const COLUMN = 'col:'

/** Card order per stage, from the server's positions. */
function toColumns(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((s) => [s.id, [] as number[]])) as Columns
  for (const d of [...deals].sort((a, b) => a.position - b.position || a.id - b.id)) columns[d.stage].push(d.id)
  return columns
}

interface Reopen {
  deal: Deal
  stage: Stage
}

export default function Pipeline() {
  const client = useQueryClient()
  const { data } = useQuery({ queryKey: ['deals'], queryFn: api.deals })
  const deals = useMemo(() => new Map((data ?? []).map((d) => [d.id, d])), [data])
  const serverColumns = useMemo(() => toColumns(data ?? []), [data])
  // A local order while a card is dragged or a move is saving; the server's otherwise.
  const [local, setLocal] = useState<Columns | null>(null)
  const columns = local ?? serverColumns
  // Drag events can come faster than renders, so the drag handlers read the latest order from here.
  const latest = useRef(columns)
  latest.current = columns
  const setColumns = (change: (prev: Columns) => Columns) => {
    latest.current = change(latest.current)
    setLocal(latest.current)
  }
  const [dragging, setDragging] = useState<number | null>(null)
  const [reopen, setReopen] = useState<Reopen | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [dialog, setDialog] = useState<ReactNode>(null)
  const [hovered, setHovered] = useState<{ deal: Deal; rect: DOMRect; left: boolean } | null>(null)

  // Go back to the server's order each time it loads, unless a card is being dragged.
  // State is adjusted during render when the data changes, as React recommends over an effect.
  const [loadedData, setLoadedData] = useState(data)
  if (data !== loadedData) {
    setLoadedData(data)
    if (dragging === null) setLocal(null)
  }

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 5000)
    return () => clearTimeout(timer)
  }, [message])

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  function columnOf(id: UniqueIdentifier): Stage | undefined {
    if (typeof id === 'string' && id.startsWith(COLUMN)) return id.slice(COLUMN.length) as Stage
    return STAGES.find((s) => latest.current[s.id].includes(id as number))?.id
  }

  function restore() {
    latest.current = serverColumns
    setLocal(null)
  }

  async function refresh() {
    await client.invalidateQueries()
  }

  async function move(deal: Deal, stage: Stage, index?: number) {
    try {
      await api.moveDeal(deal.id, stage, index)
    } catch (e) {
      restore()
      setMessage((e as Error).message)
    }
    await refresh()
  }

  /** Ask the rules what a move means, and act on it. */
  function request(deal: Deal, stage: Stage, index?: number) {
    const kind = moveKind(deal.stage, stage)
    if (kind === 'refused') {
      restore()
      setMessage(
        `A ${stageLabel(deal.stage)} deal can't move to ${stageLabel(stage)}. Move it to an open stage to reopen it.`,
      )
    } else if (kind === 'reopen') {
      restore()
      setReopen({ deal, stage })
    } else {
      move(deal, stage, index)
    }
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const from = columnOf(active.id)
    const to = columnOf(over.id)
    if (!from || !to || from === to) return
    setColumns((prev) => {
      const target = prev[to]
      const overIndex = target.indexOf(over.id as number)
      const index = overIndex >= 0 ? overIndex : target.length
      return {
        ...prev,
        [from]: prev[from].filter((id) => id !== active.id),
        [to]: [...target.slice(0, index), active.id as number, ...target.slice(index)],
      }
    })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const deal = deals.get(active.id as number)
    const to = over ? columnOf(over.id) : undefined
    setDragging(null)
    if (!deal || !over || !to) return restore()
    let list = latest.current[to]
    const oldIndex = list.indexOf(deal.id)
    const overIndex = list.indexOf(over.id as number)
    if (overIndex >= 0 && overIndex !== oldIndex) {
      list = arrayMove(list, oldIndex, overIndex)
      setColumns((prev) => ({ ...prev, [to]: list }))
    }
    const index = list.indexOf(deal.id)
    if (to === deal.stage && index === serverColumns[to].indexOf(deal.id)) return restore()
    request(deal, to, index)
  }

  if (!data) return <p className="loading">Loading the pipeline...</p>

  const dealName = (id: UniqueIdentifier) => deals.get(id as number)?.name ?? 'the deal'
  const placeName = (id?: UniqueIdentifier) => {
    const stage = id === undefined ? undefined : columnOf(id)
    return stage ? stageLabel(stage) : 'no column'
  }

  // Figures follow the cards at once: a card in a new column counts at that stage's usual probability.
  const figures = (stage: Stage) => {
    const list = columns[stage].map((id) => deals.get(id)).filter((d): d is Deal => d !== undefined)
    const expected = (d: Deal) =>
      d.stage === stage ? d.expected_revenue : Math.round((d.value * usualProbability(stage)) / 100)
    return {
      count: list.length,
      value: list.reduce((sum, d) => sum + d.value, 0),
      expected: list.reduce((sum, d) => sum + expected(d), 0),
      late: list.filter((d) => d.late && isOpen(stage)).length,
    }
  }
  const open = STAGES.filter((s) => isOpen(s.id)).map((s) => figures(s.id))
  const board = open.reduce(
    (t, f) => ({
      count: t.count + f.count,
      value: t.value + f.value,
      expected: t.expected + f.expected,
      late: t.late + f.late,
    }),
    { count: 0, value: 0, expected: 0, late: 0 },
  )
  const draggedDeal = dragging !== null ? deals.get(dragging) : undefined

  return (
    <>
      <div className="ptop">
        <h1>Pipeline</h1>
        <div className="f">
          <span>Open pipeline</span>
          <b data-testid="board-value">{money(board.value)}</b>
        </div>
        <div className="f">
          <span>Expected revenue</span>
          <b data-testid="board-expected">{money(board.expected)}</b>
        </div>
        <div className="f">
          <span>Open deals</span>
          <b data-testid="board-count">{board.count}</b>
        </div>
        <p className="note">
          {board.late > 0 && `${plural(board.late, 'open deal')} ${board.late === 1 ? 'is' : 'are'} late. `}
          Won and Lost are not in these totals.
        </p>
      </div>
      <DndContext
        sensors={sensors}
        accessibility={{
          announcements: {
            onDragStart: ({ active }) => `Picked up ${dealName(active.id)}.`,
            onDragOver: ({ active, over }) => `${dealName(active.id)} is over ${placeName(over?.id)}.`,
            onDragEnd: ({ active, over }) => `${dealName(active.id)} was dropped in ${placeName(over?.id)}.`,
            onDragCancel: ({ active }) => `Moving ${dealName(active.id)} was cancelled.`,
          },
        }}
        collisionDetection={closestCorners}
        onDragStart={({ active }) => {
          setHovered(null)
          setDragging(active.id as number)
        }}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setDragging(null)
          restore()
        }}
      >
        <div className="board">
          {STAGES.map((s) => (
            <StageColumn
              key={s.id}
              stage={s.id}
              ids={columns[s.id]}
              figures={figures(s.id)}
              deals={deals}
              onAdd={() => setDialog(<DealDialog stage={s.id} onClose={() => setDialog(null)} />)}
              onMove={request}
              onHover={(deal, rect) => setHovered(deal && rect ? { deal, rect, left: !isOpen(s.id) } : null)}
            />
          ))}
        </div>
        <DragOverlay>{draggedDeal && <CardBody deal={draggedDeal} overlay />}</DragOverlay>
      </DndContext>
      {hovered && dragging === null && <DetailsPanel {...hovered} />}
      {reopen && (
        <ConfirmDialog
          open
          title={`Reopen ${reopen.deal.name}?`}
          description={`${reopen.deal.name} is ${stageLabel(reopen.deal.stage)}. Reopening it creates a new deal at ${stageLabel(reopen.stage)} and leaves this one as it is.`}
          confirmLabel="Reopen as a new deal"
          onCancel={() => setReopen(null)}
          onConfirm={async () => {
            await api.reopenDeal(reopen.deal.id, reopen.stage)
            setReopen(null)
            await refresh()
          }}
        />
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
      {dialog}
    </>
  )
}

function StageColumn({
  stage,
  ids,
  figures,
  deals,
  onAdd,
  onMove,
  onHover,
}: {
  stage: Stage
  ids: number[]
  figures: { count: number; value: number; expected: number; late: number }
  deals: Map<number, Deal>
  onAdd: () => void
  onMove: (deal: Deal, stage: Stage) => void
  onHover: (deal: Deal | null, rect?: DOMRect) => void
}) {
  const info = stageInfo(stage)
  const { setNodeRef } = useDroppable({ id: `${COLUMN}${stage}` })
  const light = info.headerText === '#FFFFFF'
  return (
    <section className={`col col-${stage}`} style={{ background: info.tint }} aria-label={info.label}>
      <header className={`col-h${light ? ' light' : ''}`} style={{ background: info.header, color: info.headerText }}>
        <div className="r">
          <h2>
            {stage === 'won' && <CheckIcon size={15} />}
            {stage === 'lost' && <CrossIcon size={15} />}
            {info.label}
          </h2>
          <span className="n">
            <span aria-hidden="true">{figures.count}</span>
            <span className="sr-only">{figures.count} deals</span>
          </span>
        </div>
        <div className="tv" data-testid={`total-${stage}`}>
          {money(figures.value)}
        </div>
        <div className="te">
          Expected{' '}
          <span className="mono" data-testid={`expected-${stage}`}>
            {money(figures.expected)}
          </span>
        </div>
        <div className="lt">{figures.late > 0 && `${figures.late} late`}</div>
      </header>
      <button type="button" className="add" onClick={onAdd} aria-label={`Add deal in ${info.label}`}>
        <PlusIcon size={16} />
        Add deal
      </button>
      <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
        <div className="cards" ref={setNodeRef}>
          {ids.map((id) => {
            const deal = deals.get(id)
            return deal ? <Card key={id} deal={deal} column={stage} onMove={onMove} onHover={onHover} /> : null
          })}
        </div>
      </SortableContext>
    </section>
  )
}

function Card({
  deal,
  column,
  onMove,
  onHover,
}: {
  deal: Deal
  column: Stage
  onMove: (deal: Deal, stage: Stage) => void
  onHover: (deal: Deal | null, rect?: DOMRect) => void
}) {
  const { setNodeRef, listeners, transform, transition, isDragging, node } = useSortable({
    id: deal.id,
  })
  const show = () => node.current && onHover(deal, node.current.getBoundingClientRect())
  return (
    <article
      ref={setNodeRef}
      className={`card${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      aria-label={deal.name}
      data-deal-id={deal.id}
      data-stage={column}
      onMouseEnter={show}
      onMouseLeave={() => onHover(null)}
      onFocus={show}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onHover(null)}
      {...listeners}
    >
      <CardBody deal={deal} onMove={onMove} />
    </article>
  )
}

function CardBody({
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
          <Menu.Root>
            <Menu.Trigger className="c-menu" aria-label={`Move ${deal.name} to another stage`}>
              <MoreIcon size={18} />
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
        )}
      </div>
      <Link to={`/organizations/${deal.organization_id}`} className="c-org">
        {deal.organization_name}
      </Link>
      <div className="c-figs">
        <span className="c-val">{money(deal.value)}</span>
        <span className="c-prob">{deal.probability}%</span>
      </div>
      <div className="c-date">
        {open
          ? deal.planned_close_date
            ? `Close ${formatDate(deal.planned_close_date, deal.time_zone)}`
            : 'No close date'
          : `Closed ${formatDate(deal.actual_close_date, deal.time_zone)}`}
      </div>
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

function DetailsPanel({ deal, rect, left }: { deal: Deal; rect: DOMRect; left: boolean }) {
  const style = left
    ? { position: 'fixed' as const, top: rect.top - 6, left: rect.left - 280 }
    : { position: 'fixed' as const, top: rect.top - 6, left: rect.right + 10 }
  return (
    <div
      className="pop"
      style={style}
      role="tooltip"
      aria-label={`Details for ${deal.name}`}
      data-side={left ? 'left' : 'right'}
    >
      <div className="pop-h">{deal.name}</div>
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
    </div>
  )
}
