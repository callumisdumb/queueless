import type { StatusView } from '@/lib/status'

/** The stages of a request as an ordered list. Each step says in words whether it is done, next or still to come. */
export function Progress({ steps }: { steps: NonNullable<StatusView['steps']> }) {
  return (
    <ol className="app-progress">
      {steps.map((s) => (
        <li key={s.name} className={`app-progress__step app-progress__step--${s.state === 'done' ? 'done' : s.state === 'next' ? 'current' : 'todo'}`}>
          <span className="app-progress__name">{s.name}</span>
          <span className="app-progress__when">
            {s.hidden ? <span className="govuk-visually-hidden">{s.hidden} </span> : null}
            {s.when}
          </span>
        </li>
      ))}
    </ol>
  )
}
