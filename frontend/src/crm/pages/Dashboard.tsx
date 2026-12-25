import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import PageTitle from '../../components/PageTitle'
import { usePanels } from '../../components/Panels'
import Today from '../../components/Today'
import { formatDate, formatDateTime, money, moneyShort, monthName, plural } from '../../lib/format'
import { usePhone } from '../../lib/narrow'
import { useReadOnly } from '../../lib/session'
import { readToken, useTheme } from '../../lib/theme'
import { api } from '../api'
import { OverdueChip } from '../components/Chips'
import { KindIcon } from '../components/Icons'
import { EntrySource } from '../components/Timeline'
import { stageInfo } from '../lib/stages'
import type { Entry, Dashboard as Figures } from '../types'

/** Places in the dashboard's list of 12 months, which ends with this one. */
const THIS_MONTH = 11
const LAST_MONTH = THIS_MONTH - 1

/** Chart colors from the tokens. Recharts draws SVG attributes, where var() is not reliable, so it needs the values. */
function useChartColors() {
  // Subscribing re-renders the chart when the mode changes, so it reads the new values.
  useTheme()
  return {
    ink: readToken('--ink'),
    muted: readToken('--muted'),
    green: readToken('--green'),
    grey: readToken('--grey'),
    faint: readToken('--faint'),
    line: readToken('--line'),
    cursor: readToken('--bg'),
    soFar: readToken('--so-far'),
    panel: readToken('--panel'),
    tooltipLine: readToken('--tooltip-line'),
  }
}

export default function Dashboard() {
  const { data, isFetching } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard })
  const phone = usePhone()
  const { dashboardPanels } = usePanels()
  if (!data) return <p className="loading">Loading the dashboard...</p>
  const last = monthName(data.months[LAST_MONTH].month, 'long')

  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Dashboard</PageTitle>
        {phone && <Today />}
      </div>
      <div className="stack">
        <div className="hero">
          <RevenueHeadline data={data} />
          <section className="panel kpis" aria-label="Key figures">
            <Kpi
              label="Deals won this month"
              value={String(data.won_this_month.count)}
              note={`${last}: ${data.won_last_month.count}`}
              testid="kpi-won-count"
            />
            <Kpi
              label="Open pipeline"
              value={money(data.open_value)}
              note={plural(data.open_count, 'open deal')}
              testid="kpi-open"
            />
            <Kpi
              label="Expected revenue"
              value={money(data.open_expected)}
              note="Value times probability"
              testid="kpi-expected"
            />
          </section>
        </div>
        <RevenueChart data={data} />
        <div className="two">
          <WonLostChart data={data} />
          <Funnel data={data} />
        </div>
        <div className="dash-today">
          <FollowUps data={data} />
          <section className="panel" aria-labelledby="recent-h">
            <h2 className="ph" id="recent-h">
              Recent activity
            </h2>
            <div className="dash-scroll">
              {data.recent.length === 0 ? (
                <p className="fu-none">Nothing has happened yet.</p>
              ) : (
                <ol className="timeline" aria-label="Recent activity">
                  {data.recent.map((e) => (
                    <li key={e.id} className="tl">
                      <span className={`act-ic act-${e.kind}`}>
                        <KindIcon kind={e.kind} size={15} />
                      </span>
                      <div className="tl-b">
                        <div className="tl-t">{e.description}</div>
                        <div className="meta">
                          <EntrySource entry={e} />
                          <span>{formatDateTime(e.happened_at, e.time_zone)}</span>
                        </div>
                        <div className="meta">Added by {e.added_by}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </div>
      </div>
      {dashboardPanels.length > 0 && (
        <section className="money-section" aria-labelledby="money-h">
          <h2 className="money-h" id="money-h" tabIndex={-1}>
            Money
          </h2>
          <div className="money-panels">
            {dashboardPanels.map((Panel, i) => (
              // The list never changes while the app runs, so its order is a steady key.
              // biome-ignore lint/suspicious/noArrayIndexKey: see above
              <Panel key={i} />
            ))}
          </div>
        </section>
      )}
      {dashboardPanels.length > 0 && <MoneyCue />}
    </>
  )
}

/** While the Money heading is below the screen, a fade and a "Money below" chip show that the page goes on. */
function MoneyCue() {
  const [below, setBelow] = useState(false)
  useEffect(() => {
    // The section starts with the heading and runs to the end of the page, so a jump down the page can't skip it,
    // as it could skip the heading alone.
    const section = document.getElementById('money-h')?.closest('section')
    // Without an observer, as in unit tests, there is no way to know where the section is, so there is no cue.
    if (!section || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) =>
      setBelow(!entry.isIntersecting && entry.boundingClientRect.top > 0),
    )
    observer.observe(section)
    return () => observer.disconnect()
  }, [])
  if (!below) return null
  function go() {
    const heading = document.getElementById('money-h')
    if (!heading) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    heading.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    heading.focus({ preventScroll: true })
  }
  return (
    <div className="money-cue">
      <button type="button" className="money-cue-chip" onClick={go}>
        Money below
        <svg className="money-cue-arrow" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
    </div>
  )
}

function Kpi({ label, value, note, testid }: { label: string; value: string; note: string; testid: string }) {
  return (
    <div className="kpi">
      <div className="l">{label}</div>
      <div className="v" data-testid={testid}>
        {value}
      </div>
      <div className="s">{note}</div>
    </div>
  )
}

/** This month's revenue, compared with the whole of last month. */
function RevenueHeadline({ data }: { data: Figures }) {
  const last = monthName(data.months[LAST_MONTH].month, 'long')
  const won = data.won_this_month.revenue
  const wonLast = data.won_last_month.revenue
  const share = Math.round((won / wonLast) * 100)
  return (
    <section className="panel headline" aria-labelledby="headline-h">
      <div>
        <h2 id="headline-h">Revenue won in {monthName(data.months[THIS_MONTH].month, 'long')} so far</h2>
        <div className="amount" data-testid="kpi-won-revenue">
          {money(won)}
        </div>
      </div>
      {wonLast === 0 ? (
        <div className="sub">Nothing was won in {last}</div>
      ) : (
        <div>
          <div className="track" aria-hidden="true" data-testid="headline-bar">
            <div style={{ width: `${Math.min(share, 100)}%` }} />
          </div>
          <div className="sub">
            {share}% of {last}'s total, <span className="mono">{money(wonLast)}</span>
          </div>
        </div>
      )}
    </section>
  )
}

type MonthRow = Figures['months'][number] & { label: string }
type Box = { x: number; y: number; width: number; height: number }

/** The space between the won and lost parts of a column. */
const PART_GAP = 2

/** One part of a column: a flat base, and a rounded top if nothing sits on it. */
function ColumnPart({ x, y, width, height, fill, rounded }: Box & { fill: string; rounded: boolean }) {
  if (height <= 0) return null
  const r = rounded ? Math.min(4, height) : 0
  return (
    <path
      d={`M${x} ${y + height}V${y + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${y + height}Z`}
      fill={fill}
    />
  )
}

function MonthTip({ month, current }: { month?: MonthRow; current: string }) {
  if (!month) return null
  return (
    <div className="chart-tip" role="status" data-testid="month-tip">
      <b>
        {monthName(month.month, 'long')} {month.month.slice(0, 4)}
        {month.month === current && ' so far'}
      </b>
      <span>
        <i className="key" />
        Won
      </span>
      <span className="mono">{money(month.revenue)}</span>
      <span>
        <i className="key lost" />
        Lost
      </span>
      <span className="mono">{money(month.lost_value)}</span>
    </div>
  )
}

function RevenueChart({ data }: { data: Figures }) {
  const c = useChartColors()
  const phone = usePhone()
  const current = data.months[THIS_MONTH].month
  const rows: MonthRow[] = data.months.map((m) => ({
    ...m,
    label: monthName(m.month, phone ? 'narrow' : 'short'),
  }))
  const summary =
    `Value of deals won and lost by month over the last 12 months, ${money(data.revenue_total)} won and ${money(data.lost_value_total)} lost.` +
    (data.best_month
      ? ` Best month ${monthName(data.best_month, 'long')}, ${money(data.months.find((m) => m.month === data.best_month)?.revenue ?? 0)} won.`
      : '') +
    ` ${monthName(current, 'long')} so far ${money(data.months[THIS_MONTH].revenue)} won.`

  return (
    <section className="panel" aria-labelledby="revenue-h">
      <div className="chart-h">
        <div>
          <h2 id="revenue-h">Won and lost by month</h2>
          <span className="sub">Value of deals closed, last 12 months</span>
        </div>
        <div className="chart-keys">
          <div>
            <i className="key" />
            Won
            <b className="mono" data-testid="revenue-total">
              {money(data.revenue_total)}
            </b>
          </div>
          <div>
            <i className="key lost" />
            Lost
            <b className="mono" data-testid="lost-value-total">
              {money(data.lost_value_total)}
            </b>
          </div>
        </div>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls, and this is a chart. */}
      <div className="chart-wrap" role="group" aria-label={summary} data-testid="revenue-chart">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart
            data={rows}
            margin={{ top: phone ? 8 : 36, right: phone ? 0 : 8, left: 0, bottom: 0 }}
            barCategoryGap={phone ? '20%' : '30%'}
            aria-label="Press the left and right arrow keys to read each month"
          >
            <defs>
              <pattern id="soFar" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill={c.soFar} />
                <rect width="3" height="6" fill={c.green} />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke={c.line} />
            <XAxis
              dataKey="label"
              interval={0}
              tickLine={false}
              axisLine={{ stroke: c.grey }}
              tick={({ x, y, payload }) => (
                <text
                  x={x}
                  y={Number(y) + 12}
                  textAnchor="middle"
                  fontSize={12}
                  fill={payload.index === THIS_MONTH ? c.ink : c.muted}
                  fontWeight={payload.index === THIS_MONTH ? 700 : 400}
                >
                  {payload.value}
                </text>
              )}
            />
            <YAxis
              tickFormatter={moneyShort}
              tickCount={3}
              tickLine={false}
              axisLine={false}
              width={48}
              tick={{ fontFamily: 'JetBrains Mono', fontSize: 11, fill: c.muted }}
            />
            <Tooltip
              cursor={{ fill: c.cursor, stroke: 'none', radius: 8 }}
              // Clear of the highlighted column, which is up to about 90 px wide.
              offset={40}
              isAnimationActive={false}
              content={({ active, payload }) => (
                <MonthTip month={active ? payload?.[0]?.payload : undefined} current={current} />
              )}
            />
            <Bar
              dataKey="revenue"
              stackId="value"
              maxBarSize={36}
              isAnimationActive={false}
              shape={(props: unknown) => {
                const { payload: m, ...box } = props as Box & { payload: MonthRow }
                return (
                  <ColumnPart
                    {...box}
                    fill={m.month === current ? 'url(#soFar)' : c.green}
                    rounded={m.lost_value === 0}
                  />
                )
              }}
            />
            <Bar
              dataKey="lost_value"
              stackId="value"
              maxBarSize={36}
              isAnimationActive={false}
              shape={(props: unknown) => {
                const { payload: m, ...box } = props as Box & { payload: MonthRow }
                const gap = m.revenue > 0 ? PART_GAP : 0
                return <ColumnPart {...box} height={box.height - gap} fill={c.faint} rounded />
              }}
            >
              {/* A phone has no room for amounts on the columns. Tapping a month shows them. */}
              {!phone && (
                <LabelList
                  dataKey="lost_value"
                  content={(props) => {
                    const { x, y, width, index } = props as Box & { index: number }
                    const m = rows[index]
                    const isCurrent = m.month === current
                    if (!isCurrent && m.month !== data.best_month) return null
                    const mid = x + width / 2
                    return (
                      <g textAnchor="middle" fontSize={12}>
                        <text
                          x={mid}
                          y={y - (isCurrent ? 24 : 9)}
                          fontFamily="JetBrains Mono"
                          fontWeight={600}
                          fill={c.ink}
                        >
                          {money(m.revenue)}
                          {!isCurrent && (
                            <tspan fontFamily="Instrument Sans" fontWeight={500}>
                              {' won'}
                            </tspan>
                          )}
                        </text>
                        {isCurrent && (
                          <text x={mid} y={y - 9} fill={c.muted}>
                            so far
                          </text>
                        )}
                      </g>
                    )
                  }}
                />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

function WonLostChart({ data }: { data: Figures }) {
  const c = useChartColors()
  const rows = data.months.map((m) => ({
    month: m.month,
    label: monthName(m.month, 'narrow'),
    won: m.won,
    lost: -m.lost,
  }))
  return (
    <section className="panel" aria-labelledby="wonlost-h">
      <div className="ph">
        <h2 id="wonlost-h">Deals won and lost</h2>
        <span className="sub">By month closed</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <div
          className="chart-wrap"
          role="img"
          data-testid="wonlost-chart"
          aria-label={`Deals won and lost by month over the last 12 months: ${data.won_total} won, ${data.lost_total} lost.`}
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={rows}
              stackOffset="sign"
              margin={{ top: 18, right: 4, left: 4, bottom: 0 }}
              accessibilityLayer={false}
            >
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval={0}
                tick={{ fontSize: 11, fill: c.muted }}
              />
              <YAxis hide domain={['dataMin - 0.5', 'dataMax + 0.5']} />
              <ReferenceLine y={0} stroke={c.grey} />
              <Tooltip
                cursor={{ fill: c.cursor }}
                contentStyle={{ background: c.panel, borderColor: c.tooltipLine }}
                formatter={(v, name) => [Math.abs(Number(v)), name === 'won' ? 'Won' : 'Lost']}
                labelFormatter={(_l, p) => (p?.[0] ? monthName(p[0].payload.month, 'long') : '')}
              />
              <Bar
                dataKey="won"
                stackId="a"
                fill={c.green}
                radius={[3, 3, 0, 0]}
                maxBarSize={12}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="won"
                  position="top"
                  fontFamily="JetBrains Mono"
                  fontSize={11}
                  fontWeight={600}
                  fill={c.ink}
                  formatter={(v) => (Number(v) ? v : '') as string}
                />
              </Bar>
              <Bar
                dataKey="lost"
                stackId="a"
                fill={c.grey}
                radius={[3, 3, 0, 0]}
                maxBarSize={12}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="lost"
                  content={(props) => {
                    const { x, y, width, height, value } = props as {
                      x: number
                      y: number
                      width: number
                      height: number
                      value: number
                    }
                    if (!value) return null
                    // A lost bar hangs below the line, so its count goes under its lowest end.
                    return (
                      <text
                        x={x + width / 2}
                        y={Math.max(y, y + height) + 14}
                        textAnchor="middle"
                        fontFamily="JetBrains Mono"
                        fontSize={11}
                        fill={c.muted}
                      >
                        {Math.abs(value)}
                      </text>
                    )
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div style={{ flex: 'none', paddingLeft: 6, fontSize: 13 }}>
          <div style={{ marginBottom: 14 }}>
            <b className="mono" data-testid="won-total">
              {data.won_total}
            </b>{' '}
            won
          </div>
          <div className="muted">
            <span className="mono" data-testid="lost-total">
              {data.lost_total}
            </span>{' '}
            lost
          </div>
        </div>
      </div>
    </section>
  )
}

function Funnel({ data }: { data: Figures }) {
  const top = Math.max(0, ...data.funnel.map((f) => f.value))
  return (
    <section className="panel" aria-labelledby="funnel-h">
      <h2 className="ph" id="funnel-h">
        Sales funnel
      </h2>
      <div className="sub funnel-sub">Open deals by stage</div>
      <div data-testid="funnel">
        {data.funnel.map((f) => (
          <div className="lf-row" key={f.stage}>
            <div className="lf-name">
              {stageInfo(f.stage).label}
              <span>{plural(f.count, 'deal')}</span>
            </div>
            <div className="lf-track">
              {top > 0 && f.value > 0 && (
                <div
                  className="lf-bar"
                  title={`${stageInfo(f.stage).label}: ${money(f.value)}`}
                  style={{ width: `${(f.value / top) * 100}%`, background: stageInfo(f.stage).color }}
                />
              )}
            </div>
            <div className="lf-val mono">{money(f.value)}</div>
          </div>
        ))}
      </div>
      <div className="lf-totals">
        <div className="lf-box">
          <div className="lf-box-h">
            <span className="lf-dot won" aria-hidden="true" />
            Won, 12 months
          </div>
          <div className="mono" data-testid="funnel-won">
            {money(data.revenue_total)}
          </div>
        </div>
        <div className="lf-box">
          <div className="lf-box-h">
            <span className="lf-dot lost" aria-hidden="true" />
            Lost, 12 months
          </div>
          <div className="mono" data-testid="funnel-lost">
            {money(data.lost_value_total)}
          </div>
        </div>
      </div>
    </section>
  )
}

function FollowUps({ data }: { data: Figures }) {
  const client = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  // A read-only person sees the follow-ups as a plain list, with no box to tick.
  const readOnly = useReadOnly()
  async function done(e: Entry, box: HTMLInputElement) {
    setError(null)
    try {
      await api.markDone(e.id, true)
    } catch (err) {
      setError((err as Error).message)
      box.checked = false
    }
    await client.invalidateQueries()
  }
  const list = (items: Entry[], overdue: boolean) =>
    items.length === 0 ? (
      <p className="fu-none">{overdue ? 'Nothing overdue.' : 'Nothing due in the next 10 days.'}</p>
    ) : (
      <ul className="fu-list">
        {items.map((e) => (
          <li key={e.id} className="fu">
            {!readOnly && (
              <input
                type="checkbox"
                aria-label={`Mark done: ${e.description}`}
                onChange={(ev) => done(e, ev.currentTarget)}
              />
            )}
            <div className="fu-b">
              <div className="fu-t">{e.description}</div>
              <div className="meta">
                <EntrySource entry={e} />
                <span>{formatDate(e.follow_up_date, e.time_zone)}</span>
              </div>
            </div>
            {overdue && <OverdueChip />}
          </li>
        ))}
      </ul>
    )
  return (
    <section className="panel" aria-labelledby="fu-h">
      <h2 className="ph" id="fu-h">
        Follow-ups
      </h2>
      <div className="dash-scroll">
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="grp od" id="fu-overdue">
          Overdue <span className="n">{data.overdue.length}</span>
        </div>
        <section aria-labelledby="fu-overdue" data-testid="overdue">
          {list(data.overdue, true)}
        </section>
        <div className="grp" id="fu-upcoming">
          Next 10 days <span className="n">{data.upcoming.length}</span>
        </div>
        <section aria-labelledby="fu-upcoming" data-testid="upcoming">
          {list(data.upcoming, false)}
        </section>
      </div>
    </section>
  )
}
