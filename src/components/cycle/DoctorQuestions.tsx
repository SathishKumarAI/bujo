import { useState } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui'
import { uid } from '../../lib/storage'

/**
 * QUESTIONS FOR MY DOCTOR · a simple list: add, remove, and printed with the
 * summary (`DoctorPrint.tsx` reads the same list).
 *
 * Owns: the field, the list and its remove buttons. Does not own where the
 * list is kept (`settings.cycleQuestions`, written by `views/Cycle.tsx`).
 */
export function DoctorQuestions({ questions, onChange }: {
  questions: { id: string; text: string }[]
  onChange: (next: { id: string; text: string }[]) => void
}) {
  const [text, setText] = useState('')
  const add = () => {
    const t = text.trim()
    if (t) onChange([...questions, { id: uid('q'), text: t }])
    setText('')
    document.getElementById('cycle-question')?.focus()
  }
  return (
    <section aria-labelledby="cycle-questions" className="border-t-[3px] border-fg-1 pt-4">
      <h2 id="cycle-questions" className="text-title font-bold text-fg-1">Questions for my doctor</h2>
      <form className="mt-3 flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); add() }}>
        <label htmlFor="cycle-question" className="sr-only">Write a question</label>
        <Input id="cycle-question" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off"
          className="min-h-12 min-w-0 flex-[1_1_18rem]" />
        <Button type="submit" variant="primary" size="lg">Add question</Button>
      </form>
      {questions.length > 0 && (
        <ul className="mt-3 max-w-[70ch]">
          {questions.map((q) => (
            <li key={q.id} className="flex items-center justify-between gap-4 border-b border-line py-2 text-body text-fg-1">
              <span className="min-w-0">{q.text}</span>
              <button type="button" onClick={() => onChange(questions.filter((x) => x.id !== q.id))}
                className="min-h-11 shrink-0 text-body text-fg-2 underline underline-offset-4 hover:text-fg-1">
                Remove<span className="sr-only">: {q.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
