import {
  CartesianGrid, Legend, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Smiley } from '@/components/icons'
import { Card } from '../ui'
import { cat, rechartsTooltip } from '../../lib/colors'
import { justCapturedProps } from '../CaptureReceipt'
import { MONTHS, prettyMonth } from '../../lib/date'
import { CHART_FONT } from '../page/chartStyle'

type MetricsPoint = {
  day: number
  mood?: number
  stress?: number
  sleep?: number
  moodAvg?: number | null
  stressAvg?: number | null
  sleepAvg?: number | null
}

/**
 * Mood / stress / sleep line chart of the 7-day rolling averages.
 *
 * `just` is the day a capture wrote and the fields it wrote there, or null. It
 * is marked on the chart rather than by ringing the card, and that is the whole
 * point: a wellbeing metric has no row anywhere in this app — it is a field on
 * a row keyed by date, and this chart is the only place it is drawn. "Saved to
 * Tracking · mood 7" pointing at a card holding thirty days of lines is not
 * pointing at anything. A dot on the day is.
 *
 * The FIELDS matter, not just the day. "mood 7" on a day that already carries
 * stress and sleep must mark mood alone; marking the day marked all three, two
 * of them readings given days ago. Measured in a browser before the keys were
 * split per field: three dots for a one-word capture.
 */
/**
 * THREE SERIES IN ONE COLOUR (sub-screen review, rule 3: the section colour
 * and its steps, no red, blue or green per subject).
 *
 * It drew mood in `green`, stress in `red` and sleep in `blue`; red and green
 * separate by only dE 5.8 for deuteranopia in latte, vscode and dawn, so the
 * dash pattern was already doing the work. Identity is now the dash and the
 * legend, which survive greyscale; the hue is the section's, two steps.
 *
 * Only the 7-day averages are drawn. Six lines in one hue is noise, and the
 * daily reading a capture just wrote is still marked as a dot on its day.
 */
const SERIES = {
  mood: { token: 'sec', dash: undefined, label: 'Mood' },
  stress: { token: 'sec-mid', dash: '7 4', label: 'Stress' },
  sleep: { token: 'sec', dash: '2 3', label: 'Sleep' },
} as const

export function MetricsTrendCard({ chartData, ym, just = null }: {
  chartData: MetricsPoint[]
  ym: string
  just?: { day: number; fields: readonly ('mood' | 'stress' | 'sleep')[] } | null
}) {
  const marked = just == null ? null : chartData.find((p) => p.day === just.day)
  const dots = just == null ? [] : just.fields.map((key) => ({ key, colour: cat(SERIES[key].token) }))
  // Rule 6: a month with no check-in reading is hidden, not drawn as a bare grid.
  if (!chartData.some((p) => p.mood != null || p.stress != null || p.sleep != null)) return null
  const mon = MONTHS[Number(ym.slice(5)) - 1].slice(0, 3)

  return (
    <Card icon={Smiley} enlargeable band hideInfo title="Mood, stress and sleep" subtitle={`${prettyMonth(ym)}, 7-day average, 0 to 10`} className="lg:col-span-2">
      {/* The scroll-into-view target, on the plot itself and NOT on a wrapper
          around the card. The first attempt wrapped `<Card enlargeable>` in a
          `display: contents` div to keep the grid intact — and `display:
          contents` generates no box, so `getBoundingClientRect` is 0x0 and
          `scrollIntoView` silently does nothing. Measured: the dot drawn
          correctly at y=1271 in a 900px window, on a page that never scrolled.
          The attribute carries no ring class here on purpose: the chart marks
          its own point, so an outline round the card would be a second answer
          to the same question. */}
      <div {...justCapturedProps(just != null)} className="h-64 w-full" role="img" aria-label={`Line chart of 7-day-average mood, stress and sleep across ${prettyMonth(ym)}, each on a 0 to 10 scale`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
            <CartesianGrid stroke={cat('surface0')} strokeDasharray="3 3" />
            <XAxis dataKey="day" stroke={cat('overlay0')} fontSize={CHART_FONT} />
            <YAxis domain={[0, 10]} stroke={cat('overlay0')} fontSize={CHART_FONT} />
            <Tooltip contentStyle={rechartsTooltip()} labelFormatter={(d) => `${mon} ${d}`} formatter={(v) => (typeof v === 'number' ? v.toFixed(1) : v)} />
            {/* The legend names the three, so identity is never colour alone:
                one hue, told apart by the dash the legend swatch repeats. */}
            {/* `itemSorter` off, because recharts defaults it to `'value'` and
                sorted the three ALPHABETICALLY: "Mood · Sleep · Stress", which
                is not the order the card's own title reads in. Insertion order
                is the authored one. */}
            <Legend
              verticalAlign="top"
              align="right"
              height={22}
              iconSize={10}
              wrapperStyle={{ fontSize: CHART_FONT }}
              itemSorter={() => 0}
              // The swatch carries identity; the WORD does not. recharts paints
              // each legend label in its series colour by default, which puts
              // 11px of text on the card in `red` and `green`. Text wears text
              // tokens; the coloured mark beside it says which series it is.
              formatter={(value: string) => <span style={{ color: cat('subtext0') }}>{value}</span>}
            />
            {(['mood', 'stress', 'sleep'] as const).map((key) => (
              <Line
                key={`${key}Avg`}
                type="monotone"
                dataKey={`${key}Avg`}
                stroke={cat(SERIES[key].token)}
                strokeDasharray={SERIES[key].dash}
                dot={false}
                connectNulls
                strokeWidth={2.5}
                name={SERIES[key].label}
              />
            ))}
            {marked && dots.map(({ key, colour }) => {
              const y = marked[key]
              if (typeof y !== 'number') return null
              return (
                <ReferenceDot
                  key={key}
                  x={marked.day}
                  y={y}
                  r={5}
                  fill={colour}
                  stroke={cat('text')}
                  strokeWidth={2}
                  // The series name, not "new": read out on its own this says
                  // which reading was just taken, which is the useful half.
                  label={{ value: `${SERIES[key].label} ${y}`, position: 'top', fill: cat('text'), fontSize: CHART_FONT }}
                />
              )
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
