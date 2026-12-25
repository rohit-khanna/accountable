import { useQuery } from '@tanstack/react-query'
import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatPrice } from '../../../lib/cents'
import { formatDate, moneyShort, monthName, plural } from '../../../lib/format'
import { usePhone } from '../../../lib/narrow'
import { readToken, useTheme } from '../../../lib/theme'
import { billsApi } from '../api'
import { CATEGORIES, DUE_SOON_DAYS } from '../lib/rules'
import type { BillsFigures, BriefBill, Category, MonthSpending } from '../types'
import CategoryDot from './CategoryDot'

const CENTS_PER_DOLLAR = 100
// The spending chart's height, the room for its dollar axis, and its widest column.
const CHART_HEIGHT = 260
const AXIS_WIDTH = 48
const MAX_BAR_WIDTH = 44

/** The bills panels in the dashboard's Money section: what's owed, what's due soon, and spending by category. */
export default function BillsDashboard() {
  const { data, isError } = useQuery({ queryKey: ['bills-dashboard'], queryFn: billsApi.dashboard })
  if (isError) return <p className="form-error bills-dash">The bills figures couldn't be loaded.</p>
  if (!data) return <p className="loading bills-dash">Loading the bills figures...</p>
  return (
    <div className="bills-dash">
      <BillsToPay data={data} />
      <DueSoon data={data} />
      <Spending months={data.spending} />
    </div>
  )
}

function BillsToPay({ data }: { data: BillsFigures }) {
  return (
    <section className="panel" aria-labelledby="bills-to-pay-h">
      <h2 className="ph" id="bills-to-pay-h">
        Bills to pay
      </h2>
      <div className="bills-big mono" data-testid="bills-unpaid">
        {formatPrice(data.unpaid.total_cents)}
      </div>
      <div className="sub">{plural(data.unpaid.count, 'unpaid bill')}</div>
      <div className="bills-overdue" data-testid="bills-overdue">
        <span>
          <span className="mono">{formatPrice(data.overdue.total_cents)}</span> overdue,{' '}
          {plural(data.overdue.count, 'bill')}
        </span>
      </div>
      {data.overdue_bills.length > 0 && (
        <div className="bills-overdue-list">
          <h3 className="due-soon-h">Overdue</h3>
          <ul className="overdue-bills" aria-label="Overdue bills">
            {data.overdue_bills.map((b) => (
              <li key={b.id} className="overdue-bill">
                <span>
                  <Link className="rec" to={`/bills/${b.id}`}>
                    {b.supplier_name}
                  </Link>
                  <span className="sub">{plural(-b.days, 'day')} late</span>
                </span>
                <span className="mono">{formatPrice(b.total_cents)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function DueSoon({ data }: { data: BillsFigures }) {
  const total = data.due_soon.reduce((sum, b) => sum + b.total_cents, 0)
  return (
    <section className="panel" aria-labelledby="due-soon-h">
      <div className="ph">
        <h2 id="due-soon-h">Due in the next 30 days</h2>
        {data.due_soon.length > 0 && (
          <span className="sub mono">
            {formatPrice(total)}, {plural(data.due_soon.length, 'bill')}
          </span>
        )}
      </div>
      {data.due_soon.length === 0 ? (
        <p className="fu-none">Nothing due in the next 30 days.</p>
      ) : (
        <>
          <Timeline bills={data.due_soon} />
          <ul className="overdue-bills due-bills" aria-label="Bills due">
            {data.due_soon.map((b) => (
              <li key={b.id} className="overdue-bill">
                <span>
                  <Link className="rec" to={`/bills/${b.id}`}>
                    {b.supplier_name}
                  </Link>
                  <span className="sub">Due {formatDate(b.due_date, b.time_zone)}</span>
                </span>
                <span className="mono">{formatPrice(b.total_cents)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

// The timeline's drawing, in its own units. It is drawn at the panel's measured width; these widths are used only
// where the width can't be measured: narrower on a phone, so its text stays readable and labels stack instead.
const WIDE = 560
const PHONE_WIDE = 320
const EDGE = 10
const DAYS = DUE_SOON_DAYS
const AXIS_GAP = 22
const LEVEL_HEIGHT = 34
const TOP_ROOM = 14
const TICK_ROOM = 30
// About how wide a label is per letter, and the least room between two labels on one level.
const LETTER_WIDTH = 7
const LABEL_GAP = 12
const TICK_DAYS = [0, 10, 20, 30]
// The marker's size, how far a label sits from its line, the amount's line under the supplier's name,
// and the day labels under the axis.
const DOT_RADIUS = 5
const LABEL_OFFSET = 6
const AMOUNT_LINE = 14
const TICK_LINE = 20

const dayX = (day: number, width: number) => EDGE + ((width - 2 * EDGE) * day) / DAYS

interface Placed {
  bill: BriefBill
  x: number
  level: number
  nearEnd: boolean
}

/** Puts each label on the lowest level where it doesn't overlap a label already placed there. */
function placeLabels(bills: BriefBill[], drawingWidth: number): Placed[] {
  const taken: { level: number; from: number; to: number }[] = []
  return bills.map((bill) => {
    const x = dayX(bill.days, drawingWidth)
    const labelWidth = Math.max(bill.supplier_name.length, formatPrice(bill.total_cents).length) * LETTER_WIDTH
    // A label that would run past the end sits on the left of its line, so it stays inside the panel.
    const nearEnd = x + LABEL_OFFSET + labelWidth > drawingWidth
    const from = nearEnd ? x - labelWidth : x
    const to = nearEnd ? x : x + labelWidth
    let level = 0
    while (taken.some((t) => t.level === level && from < t.to + LABEL_GAP && to > t.from - LABEL_GAP)) level += 1
    taken.push({ level, from, to })
    return { bill, x, level, nearEnd }
  })
}

/** Each bill due in the next 30 days as a marker on a date line, labeled with its supplier and total. */
function Timeline({ bills }: { bills: BriefBill[] }) {
  const box = useRef<SVGSVGElement>(null)
  const fallback = usePhone() ? PHONE_WIDE : WIDE
  const [measured, setMeasured] = useState<number | undefined>(undefined)
  useLayoutEffect(() => {
    const el = box.current
    // Test browsers have no ResizeObserver: the drawing then keeps its fixed width and scales to the panel.
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setMeasured(el.clientWidth || undefined))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  // Drawn at the panel's own width, so the text keeps its size however wide the panel is.
  const width = measured ?? fallback
  const placed = placeLabels(bills, width)
  const levels = Math.max(...placed.map((p) => p.level)) + 1
  const axisY = TOP_ROOM + AXIS_GAP + (levels - 1) * LEVEL_HEIGHT + AMOUNT_LINE
  const summary = bills.map((b) => `${b.supplier_name} ${formatPrice(b.total_cents)} in ${plural(b.days, 'day')}`)
  return (
    <svg
      ref={box}
      className="bill-timeline"
      viewBox={`0 0 ${width} ${axisY + TICK_ROOM}`}
      role="img"
      aria-label={`Bills due in the next 30 days: ${summary.join(', ')}.`}
    >
      <line className="tl-axis" x1={EDGE} x2={width - EDGE} y1={axisY} y2={axisY} />
      {TICK_DAYS.map((day) => (
        <text
          key={day}
          className="tl-tick"
          x={dayX(day, width)}
          y={axisY + TICK_LINE}
          textAnchor={day === 0 ? 'start' : day === DAYS ? 'end' : 'middle'}
        >
          {day === 0 ? 'Today' : `${day} days`}
        </text>
      ))}
      {/* Every stem and dot first, then every label, so a label sits over its neighbours' stems. */}
      {placed.map(({ bill, x, level }) => (
        <g key={bill.id}>
          <line
            className="tl-stem"
            x1={x}
            x2={x}
            y1={axisY - AXIS_GAP - level * LEVEL_HEIGHT + LABEL_OFFSET}
            y2={axisY}
          />
          <circle className="tl-dot" cx={x} cy={axisY} r={DOT_RADIUS} />
        </g>
      ))}
      {placed.map(({ bill, x, level, nearEnd }) => {
        const y = axisY - AXIS_GAP - level * LEVEL_HEIGHT
        const labelX = nearEnd ? x - LABEL_OFFSET : x + LABEL_OFFSET
        const anchor = nearEnd ? 'end' : 'start'
        return (
          <g key={bill.id}>
            <text className="tl-name" x={labelX} y={y} textAnchor={anchor}>
              {bill.supplier_name}
            </text>
            <text className="tl-amount" x={labelX} y={y + AMOUNT_LINE} textAnchor={anchor}>
              {formatPrice(bill.total_cents)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Category colors from the tokens. Recharts draws SVG attributes, where var() is not reliable, so it needs the values. */
function useCategoryColors(): Record<Category, string> {
  // Subscribing re-renders the chart when the mode changes, so it reads the new values.
  useTheme()
  return Object.fromEntries(CATEGORIES.map((c) => [c.id, readToken(`--cat-${c.id}`)])) as Record<Category, string>
}

function Spending({ months }: { months: MonthSpending[] }) {
  const colors = useCategoryColors()
  const phone = usePhone()
  const line = readToken('--line')
  const muted = readToken('--muted')
  const totals = Object.fromEntries(
    CATEGORIES.map((c) => [c.id, months.reduce((sum, m) => sum + m[c.id], 0)]),
  ) as Record<Category, number>
  // The chart's axis is in dollars, like the other dashboard charts.
  const rows = months.map((m) => ({
    ...m,
    label: monthName(m.month, phone ? 'narrow' : 'short'),
    ...Object.fromEntries(CATEGORIES.map((c) => [`${c.id}_dollars`, m[c.id] / CENTS_PER_DOLLAR])),
  }))
  const summary = `Spending on paid bills by category, by the month they were paid, over the last 12 months: ${CATEGORIES.map((c) => `${c.label} ${formatPrice(totals[c.id])}`).join(', ')}.`

  return (
    <section className="panel bills-spending" aria-labelledby="spending-h">
      <div className="chart-h">
        <div>
          <h2 id="spending-h">Spending by category</h2>
          <span className="sub">Paid bills, by the month they were paid</span>
        </div>
        <ul className="spending-keys" aria-label="Spending by category, last 12 months">
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <CategoryDot category={c.id} /> <span className="mono">{formatPrice(totals[c.id])}</span>
            </li>
          ))}
        </ul>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls, and this is a chart. */}
      <div className="chart-wrap" role="group" aria-label={summary} data-testid="spending-chart">
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <BarChart
            data={rows}
            margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
            aria-label="Press the left and right arrow keys to read each month"
          >
            <CartesianGrid vertical={false} stroke={line} />
            <XAxis
              dataKey="label"
              interval={0}
              tickLine={false}
              axisLine={{ stroke: line }}
              tick={{ fontSize: 12, fill: muted }}
            />
            <YAxis
              tickFormatter={moneyShort}
              tickCount={4}
              tickLine={false}
              axisLine={false}
              width={AXIS_WIDTH}
              tick={{ fontFamily: 'JetBrains Mono', fontSize: 11, fill: muted }}
            />
            <Tooltip
              cursor={{ fill: readToken('--bg'), stroke: 'none', radius: 8 }}
              isAnimationActive={false}
              content={({ active, payload }) => <SpendingTip month={active ? payload?.[0]?.payload : undefined} />}
            />
            {CATEGORIES.map((c) => (
              <Bar
                key={c.id}
                dataKey={`${c.id}_dollars`}
                name={c.label}
                stackId="spend"
                fill={colors[c.id]}
                maxBarSize={MAX_BAR_WIDTH}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

function SpendingTip({ month }: { month?: MonthSpending }) {
  if (!month) return null
  return (
    <div className="chart-tip">
      <b>{monthName(month.month, 'long')}</b>
      {CATEGORIES.map((c) => (
        <Fragment key={c.id}>
          <CategoryDot category={c.id} />
          <span className="mono">{formatPrice(month[c.id])}</span>
        </Fragment>
      ))}
    </div>
  )
}
