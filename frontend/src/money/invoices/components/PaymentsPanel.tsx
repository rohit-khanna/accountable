import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatPrice } from '../../../lib/cents'
import { money, moneyShort, monthName } from '../../../lib/format'
import { usePhone } from '../../../lib/narrow'
import { readToken, useTheme } from '../../../lib/theme'
import { invoicesApi } from '../api'
import type { InvoiceDashboard } from '../types'

const CENTS_PER_DOLLAR = 100

type MonthRow = { month: string; label: string; dollars: number; cents: number }
type Box = { x: number; y: number; width: number }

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
  }
}

function MonthTip({ month, current }: { month?: MonthRow; current: string }) {
  if (!month) return null
  return (
    <div className="chart-tip" role="status" data-testid="payments-tip">
      <b>
        {monthName(month.month, 'long')} {month.month.slice(0, 4)}
        {month.month === current && ' so far'}
      </b>
      <span>
        <i className="key" />
        Received
      </span>
      <span className="mono">{formatPrice(month.cents)}</span>
    </div>
  )
}

/** The payments received in each of the last 12 months, by payment date. This month is hatched, "so far". */
export default function PaymentsPanel() {
  const { data } = useQuery({ queryKey: ['invoices', 'dashboard'], queryFn: invoicesApi.dashboard })
  const total = data ? data.payments.reduce((sum, month) => sum + month.cents, 0) : 0
  return (
    <section className="panel" aria-labelledby="payments-received-h">
      <div className="chart-h">
        <div>
          <h2 id="payments-received-h">Payments received</h2>
          <span className="sub">By payment date, last 12 months</span>
        </div>
        {data && (
          <div className="chart-keys">
            <div>
              <i className="key" />
              Received
              <b className="mono" data-testid="payments-total">
                {formatPrice(total)}
              </b>
            </div>
          </div>
        )}
      </div>
      {data && <PaymentsChart data={data} total={total} />}
    </section>
  )
}

function PaymentsChart({ data, total }: { data: InvoiceDashboard; total: number }) {
  const c = useChartColors()
  const phone = usePhone()
  const current = data.payments[data.payments.length - 1].month
  const rows: MonthRow[] = data.payments.map((m) => ({
    month: m.month,
    label: monthName(m.month, phone ? 'narrow' : 'short'),
    dollars: m.cents / CENTS_PER_DOLLAR,
    cents: m.cents,
  }))
  const best = rows.reduce((top, row) => (row.cents > top.cents ? row : top), rows[0])
  const summary =
    `Payments received by month over the last 12 months, ${formatPrice(total)} in all.` +
    (best.cents > 0 ? ` Best month ${monthName(best.month, 'long')}, ${formatPrice(best.cents)}.` : '') +
    ` ${monthName(current, 'long')} so far ${formatPrice(rows[rows.length - 1].cents)}.`

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls, and this is a chart.
    <div className="chart-wrap" role="group" aria-label={summary} data-testid="payments-chart">
      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          data={rows}
          margin={{ top: phone ? 8 : 36, right: phone ? 0 : 8, left: 0, bottom: 0 }}
          barCategoryGap={phone ? '20%' : '30%'}
          aria-label="Press the left and right arrow keys to read each month"
        >
          <defs>
            <pattern
              id="paymentsSoFar"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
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
            tick={{ fontSize: 12, fill: c.muted }}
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
            offset={40}
            isAnimationActive={false}
            content={({ active, payload }) => (
              <MonthTip month={active ? payload?.[0]?.payload : undefined} current={current} />
            )}
          />
          <Bar
            dataKey="dollars"
            maxBarSize={36}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            shape={(props: unknown) => {
              const { payload: m, x, y, width, height } = props as Box & { payload: MonthRow; height: number }
              if (height <= 0) return <g />
              return (
                <rect
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  rx={4}
                  fill={m.month === current ? 'url(#paymentsSoFar)' : c.green}
                />
              )
            }}
          >
            {/* A phone has no room for amounts on the columns. Tapping a month shows them. */}
            {!phone && (
              <LabelList
                dataKey="dollars"
                content={(props) => {
                  const { x, y, width, index } = props as Box & { index: number }
                  const m = rows[index]
                  const isCurrent = m.month === current
                  if (!isCurrent && (m.month !== best.month || best.cents === 0)) return null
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
                        {money(m.dollars)}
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
  )
}
