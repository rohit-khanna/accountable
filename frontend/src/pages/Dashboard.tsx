import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api'
import { OverdueChip } from '../components/Chips'
import { KindIcon } from '../components/Icons'
import { EntrySource } from '../components/Timeline'
import { formatDate, formatDateTime, longDate, money, moneyShort, monthName, plural } from '../lib/format'
import { stageInfo } from '../lib/stages'
import { readToken, useTheme } from '../lib/theme'
import type { Entry, Dashboard as Figures } from '../types'

/** Chart colors from the tokens. Recharts draws SVG attributes, where var() is not reliable, so it needs the values. */
function useChartColors() {
  // Subscribing re-renders the chart when the mode changes, so it reads the new values.
  useTheme()
  return {
    ink: readToken('--ink'),
    muted: readToken('--muted'),
    green: readToken('--green'),
    grey: readToken('--grey'),
    line: readToken('--line'),
    cursor: readToken('--bg'),
    soFar: readToken('--so-far'),
    panel: readToken('--panel'),
    tooltipLine: readToken('--tooltip-line'),
    tooltipText: readToken('--tooltip-text'),
  }
}

export default function Dashboard() {
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard })
  if (!data) return <p className="loading">Loading the dashboard...</p>
  const last = monthName(data.months[10].month, 'long')

  return (
    <>
      <div className="page-h" style={{ justifyContent: 'flex-start', alignItems: 'baseline' }}>
        <h1>Dashboard</h1>
        <span className="sub-t">{longDate(data.today)}</span>
      </div>
      <div className="dash">
        <div className="stack">
          <section className="panel kpis" aria-label="Key figures">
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
            <Kpi
              label="Revenue won this month"
              value={money(data.won_this_month.revenue)}
              note={`${last}: ${money(data.won_last_month.revenue)}`}
              testid="kpi-won-revenue"
            />
            <Kpi
              label="Deals won this month"
              value={String(data.won_this_month.count)}
              note={`${last}: ${data.won_last_month.count}`}
              testid="kpi-won-count"
            />
          </section>
          <RevenueChart data={data} />
          <div className="two">
            <WonLostChart data={data} />
            <Funnel data={data} />
          </div>
        </div>
        <div className="stack">
          <FollowUps data={data} />
          <section className="panel" aria-labelledby="recent-h">
            <h2 className="ph" id="recent-h">
              Recent activity
            </h2>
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
          </section>
        </div>
      </div>
    </>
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

function RevenueChart({ data }: { data: Figures }) {
  const c = useChartColors()
  const current = data.months[data.months.length - 1].month
  const rows = data.months.map((m) => ({ ...m, label: monthName(m.month) }))
  const year = current.slice(0, 4)
  const summary =
    `Revenue won by month over the last 12 months, ${money(data.revenue_total)} in total.` +
    (data.best_month
      ? ` Best month ${monthName(data.best_month, 'long')}, ${money(data.months.find((m) => m.month === data.best_month)?.revenue ?? 0)}.`
      : '') +
    ` ${monthName(current, 'long')} so far ${money(data.months[data.months.length - 1].revenue)}.`

  return (
    <section className="panel" aria-labelledby="revenue-h">
      <div className="ph">
        <h2 id="revenue-h">Revenue won by month</h2>
        <span className="sub">
          Last 12 months to {monthName(current)} {year},{' '}
          <span className="mono" data-testid="revenue-total">
            {money(data.revenue_total)}
          </span>{' '}
          in total
        </span>
      </div>
      <div className="chart-wrap" role="img" aria-label={summary} data-testid="revenue-chart">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={rows} margin={{ top: 24, right: 70, left: 0, bottom: 0 }} accessibilityLayer={false}>
            <defs>
              <pattern id="soFar" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" fill={c.soFar} />
                <rect width="2.5" height="7" fill={c.green} />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke={c.line} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: c.grey }}
              tick={({ x, y, payload }) => (
                <text
                  x={x}
                  y={Number(y) + 12}
                  textAnchor="middle"
                  fontSize={12}
                  fill={payload.index === 11 ? c.ink : c.muted}
                  fontWeight={payload.index === 11 ? 700 : 400}
                >
                  {payload.value}
                </text>
              )}
            />
            <YAxis
              tickFormatter={moneyShort}
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fontFamily: 'JetBrains Mono', fontSize: 11, fill: c.muted }}
            />
            <Tooltip
              cursor={{ fill: c.cursor }}
              contentStyle={{ background: c.panel, borderColor: c.tooltipLine }}
              itemStyle={{ color: c.tooltipText }}
              formatter={(v) => [money(Number(v)), 'Revenue won']}
              labelFormatter={(_l, p) => (p?.[0] ? monthName(p[0].payload.month, 'long') : '')}
            />
            <Bar dataKey="revenue" radius={[3, 3, 0, 0]} maxBarSize={40} isAnimationActive={false}>
              {rows.map((m) => (
                <Cell
                  key={m.month}
                  fill={m.month === current ? 'url(#soFar)' : c.green}
                  stroke={m.month === current ? c.green : undefined}
                  strokeWidth={m.month === current ? 1.5 : 0}
                />
              ))}
              <LabelList
                dataKey="revenue"
                content={(props) => {
                  const { x, y, width, index } = props as {
                    x: number
                    y: number
                    width: number
                    index: number
                  }
                  const m = rows[index]
                  if (m.month === current) {
                    return (
                      <g>
                        <text
                          x={x + width + 8}
                          y={Math.min(y, 200) + 4}
                          fontFamily="JetBrains Mono"
                          fontSize={12}
                          fontWeight={600}
                          fill={c.ink}
                        >
                          {money(m.revenue)}
                        </text>
                        <text x={x + width + 8} y={Math.min(y, 200) + 19} fontSize={12} fill={c.muted}>
                          so far
                        </text>
                      </g>
                    )
                  }
                  if (m.month === data.best_month) {
                    return (
                      <text
                        x={x + width / 2}
                        y={y - 8}
                        textAnchor="middle"
                        fontFamily="JetBrains Mono"
                        fontSize={12}
                        fontWeight={600}
                        fill={c.ink}
                      >
                        {money(m.revenue)}
                      </text>
                    )
                  }
                  return null
                }}
              />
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
  const top = data.funnel[0]?.value || 1
  return (
    <section className="panel" aria-labelledby="funnel-h">
      <h2 className="ph" id="funnel-h">
        Sales funnel
      </h2>
      <div className="sub funnel-sub">Deals created in the last 12 months, by the furthest stage each one reached</div>
      <div data-testid="funnel">
        {data.funnel.map((f, i) => {
          const next = data.funnel[i + 1]
          return (
            <div key={f.stage}>
              <div className="lf-row">
                <div className="lf-name">
                  {stageInfo(f.stage).label}
                  <span>{plural(f.count, 'deal')}</span>
                </div>
                <div className="lf-track">
                  <div
                    className="lf-bar"
                    title={`${stageInfo(f.stage).label}: ${money(f.value)}`}
                    style={{
                      width: `${(f.value / top) * 100}%`,
                      background: stageInfo(f.stage).color,
                    }}
                  />
                </div>
                <div className="lf-val mono">{money(f.value)}</div>
              </div>
              {next && (
                <div className="lf-step">
                  {f.value ? `${Math.round((next.value / f.value) * 100)}% of value moved on` : 'No value yet'}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function FollowUps({ data }: { data: Figures }) {
  const client = useQueryClient()
  const [error, setError] = useState<string | null>(null)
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
            <input
              type="checkbox"
              aria-label={`Mark done: ${e.description}`}
              onChange={(ev) => done(e, ev.currentTarget)}
            />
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
    </section>
  )
}
