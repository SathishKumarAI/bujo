import { useEffect, useState } from 'react'
import { cat } from '../../lib/colors'
import { Button } from '../ui/button'
import {
  PRESETS, useFocusTimer, secondsLeft, isRunning, phaseSeconds,
  start, pause, resume, reset, setPreset, advance, setTone, TIMER_TONES,
} from '../../lib/focusTimer'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The Focus page's work timer: a large ring, the time, the break in words,
 * three presets and one Start button (round two redesign, "Mind: Focus").
 *
 * Owns the drawing only. The state is `lib/focusTimer.ts` (a wall-clock
 * `endsAt`, so the block keeps running when you leave the page), and a
 * finished block is logged by `useFocusTimerRunner` in the shell, never here,
 * or a block would log twice. Since the side rail's timer went (round two),
 * this ring is the timer's only drawing on a desktop.
 *
 * Controls by state, from the brief's decision table:
 * - idle: Start (the screen's one primary) and the presets.
 * - running: Pause, Start over, Skip.
 * - paused: Resume, Start over, Skip.
 *
 * The ring's color choice is one quiet toggle at the foot. The brief moves it
 * to Settings, Appearance; that is a shared file, so it stays reachable here
 * until Settings takes it.
 */
export function FocusTimer() {
  const t = useFocusTimer()
  const running = isRunning(t)
  const preset = PRESETS[t.presetIndex] ?? PRESETS[1]
  const total = phaseSeconds(t)
  const [, repaint] = useState(0)
  const [colors, setColors] = useState(false)

  // Repaint only. The number is derived from `Date.now()`, so a throttled tick
  // makes it stale, never wrong.
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => repaint((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [running])

  const shown = secondsLeft(t)
  const paused = !running && shown < total
  const idle = !running && !paused
  const pct = total ? ((total - shown) / total) * 100 : 0
  // The ring is drawn in viewBox units and scaled by CSS.
  const BOX = 240
  const R = 108
  const C = 2 * Math.PI * R
  const accent = t.mode === 'work' ? cat(t.tone) : cat('green')
  const next = t.mode === 'work' ? `then a ${preset.b}-minute break` : `break, then ${preset.w} minutes of work`

  return (
    <div className="flex flex-col items-center">
      <div className="relative grid w-full max-w-[18rem] place-items-center">
        <svg viewBox={`0 0 ${BOX} ${BOX}`} className="w-full" aria-hidden>
          <circle cx={BOX / 2} cy={BOX / 2} r={R} fill="none" stroke={cat('surface1')} strokeWidth="10" />
          <circle
            cx={BOX / 2}
            cy={BOX / 2}
            r={R}
            fill="none"
            stroke={accent}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct / 100)}
            transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
            className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-1000 motion-safe:ease-linear"
          />
        </svg>
        <div className="absolute text-center">
          <p className="num text-answer font-bold text-fg-1">
            {pad(Math.floor(shown / 60))}:{pad(shown % 60)}
          </p>
          {/* Live on the phase line, not the clock: a region that changes every
              second talks over itself. */}
          <p className="mt-1 text-label text-fg-2" aria-live="polite">
            {paused ? 'Paused, ' : ''}{next}
            <span className="sr-only">
              , {t.blocks} {t.blocks === 1 ? 'block' : 'blocks'} done today
            </span>
          </p>
        </div>
      </div>

      {idle && (
        <div className="mt-6 flex flex-wrap justify-center gap-2" role="group" aria-label="Work and break length">
          {PRESETS.map((p, i) => {
            const on = i === t.presetIndex
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => setPreset(i)}
                aria-pressed={on}
                className={`min-h-11 rounded-pill border px-4 text-body transition-colors ${
                  on ? 'border-transparent bg-sec-fill font-medium text-sec-on-fill' : 'border-line-strong text-fg-1 hover:bg-ink-2'
                }`}
              >
                {p.w} min, {p.b} break
              </button>
            )
          })}
        </div>
      )}

      <div className="mt-5 flex w-full max-w-[18rem] flex-col items-stretch gap-2">
        {idle ? (
          <Button variant="primary" size="lg" onClick={() => start('work')}>Start</Button>
        ) : (
          <>
            <Button variant="primary" size="lg" onClick={() => (running ? pause() : resume())}>
              {running ? 'Pause' : 'Resume'}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="lg" onClick={() => reset()}>Start over</Button>
              {/* Skip does NOT log the rest of the block: you did not do it. */}
              <Button variant="secondary" size="lg" onClick={() => advance()}>Skip</Button>
            </div>
          </>
        )}
      </div>

      <p className="mt-4 text-label text-fg-2">
        {t.blocks > 0
          ? `${t.blocks} ${t.blocks === 1 ? 'block' : 'blocks'} done today`
          : 'A finished block logs itself'}
      </p>

      <button
        type="button"
        onClick={() => setColors((v) => !v)}
        aria-expanded={colors}
        className="mt-1 min-h-11 px-2 text-label text-sec-text underline-offset-2 hover:underline"
      >
        Timer color
      </button>
      {colors && (
        <div className="flex flex-wrap items-center justify-center gap-1" role="group" aria-label="Timer color">
          {TIMER_TONES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setTone(c)}
              aria-pressed={t.tone === c}
              aria-label={`Timer color: ${c}`}
              title={c}
              className="grid size-11 place-items-center rounded-control transition-colors hover:bg-ink-2"
            >
              <span
                className="block size-4 rounded-pill"
                style={{
                  background: cat(c),
                  outline: t.tone === c ? `2px solid ${cat(c)}` : 'none',
                  outlineOffset: 2,
                }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
