/**
 * GOV.UK Frontend components as small React components. The markup follows the GOV.UK Design System
 * examples for version 6.6, so the styles, the accessibility features and the behaviour without
 * JavaScript are all as GOV.UK built and tested them.
 */
import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Part } from '@/lib/dob'
import type { FieldError } from '@/lib/flash'
import { LINK, lines } from '@/lib/wording'
import { FocusOnMount } from './client'

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ')

/** A piece of wording, with [words](https://address) and [words](/page) turned into links. Everything else is plain text. */
export function Words({ text }: { text: string }) {
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(LINK)) {
    const start = m.index ?? 0
    if (start > last) out.push(text.slice(last, start))
    const href = m[2]
    out.push(
      href.startsWith('/') ? (
        <Link key={start} className="govuk-link" href={href} prefetch={false}>
          {m[1]}
        </Link>
      ) : (
        <a key={start} className="govuk-link" href={href} rel="noreferrer">
          {m[1]}
        </a>
      ),
    )
    last = start + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return <>{out}</>
}

export function P({ text, className = 'govuk-body' }: { text: string; className?: string }) {
  return (
    <p className={className}>
      <Words text={text} />
    </p>
  )
}

/** A ".list" line of wording shown as a bulleted list. */
export function Bullets({ text }: { text: string }) {
  return (
    <ul className="govuk-list govuk-list--bullet">
      {lines(text).map((line, i) => (
        <li key={i}>
          <Words text={line} />
        </li>
      ))}
    </ul>
  )
}

export function ErrorSummary({ title, errors }: { title: string; errors: FieldError[] }) {
  if (!errors.length) return null
  return (
    <FocusOnMount className="govuk-error-summary" data-module="govuk-error-summary">
      <div role="alert">
        <h2 className="govuk-error-summary__title">{title}</h2>
        <div className="govuk-error-summary__body">
          <ul className="govuk-list govuk-error-summary__list">
            {errors.map((e) => (
              <li key={e.field}>
                <a href={`#${e.href}`}>{e.text}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </FocusOnMount>
  )
}

export function ErrorMessage({ id, prefix, text }: { id: string; prefix: string; text: string }) {
  return (
    <p id={id} className="govuk-error-message">
      <span className="govuk-visually-hidden">{prefix}</span> {text}
    </p>
  )
}

interface FieldBase {
  id: string
  name?: string
  label: string
  hint?: string
  error?: string
  errorPrefix: string
  /** Makes the label the page heading, for pages that ask one question. */
  heading?: boolean
  size?: 's' | 'm' | 'l'
}

function Label({ id, label, heading, size }: Pick<FieldBase, 'id' | 'label' | 'heading' | 'size'>) {
  const cls = cx('govuk-label', size && `govuk-label--${size}`)
  return heading ? (
    <h1 className="govuk-label-wrapper">
      <label className={cls} htmlFor={id}>
        {label}
      </label>
    </h1>
  ) : (
    <label className={cls} htmlFor={id}>
      {label}
    </label>
  )
}

export function TextInput(
  props: FieldBase & {
    value?: string
    width?: 2 | 3 | 4 | 5 | 10 | 20 | 30
    type?: 'text' | 'password'
    autoComplete?: string
    spellCheck?: boolean
    autoCapitalize?: string
    inputMode?: 'text' | 'numeric'
  },
) {
  const { id, name = id, hint, error, errorPrefix } = props
  const describedBy = cx(hint && `${id}-hint`, error && `${id}-error`) || undefined
  return (
    <div className={cx('govuk-form-group', error && 'govuk-form-group--error')}>
      <Label {...props} />
      {hint ? (
        <div id={`${id}-hint`} className="govuk-hint">
          <Words text={hint} />
        </div>
      ) : null}
      {error ? <ErrorMessage id={`${id}-error`} prefix={errorPrefix} text={error} /> : null}
      <input
        className={cx('govuk-input', props.width && `govuk-input--width-${props.width}`, error && 'govuk-input--error')}
        id={id}
        name={name}
        type={props.type ?? 'text'}
        defaultValue={props.value}
        aria-describedby={describedBy}
        autoComplete={props.autoComplete}
        spellCheck={props.spellCheck}
        autoCapitalize={props.autoCapitalize}
        inputMode={props.inputMode}
      />
    </div>
  )
}

export function DateInput({
  id,
  legend,
  hint,
  error,
  errorPrefix,
  values,
  badParts,
  labels,
  birthday = false,
  size = 'm',
}: {
  id: string
  legend: string
  hint?: string
  error?: string
  errorPrefix: string
  values: Partial<Record<Part, string>>
  /** Which boxes to mark as wrong. With an error and no parts given, all three are marked. */
  badParts?: Part[]
  labels: Record<Part, string>
  birthday?: boolean
  size?: 's' | 'm' | 'l'
}) {
  const describedBy = cx(hint && `${id}-hint`, error && `${id}-error`) || undefined
  const bad = (p: Part) => !!error && (!badParts?.length || badParts.includes(p))
  const parts: [Part, 2 | 4][] = [
    ['day', 2],
    ['month', 2],
    ['year', 4],
  ]
  return (
    <div className={cx('govuk-form-group', error && 'govuk-form-group--error')}>
      <fieldset className="govuk-fieldset" role="group" aria-describedby={describedBy}>
        <legend className={`govuk-fieldset__legend govuk-fieldset__legend--${size}`}>{legend}</legend>
        {hint ? (
          <div id={`${id}-hint`} className="govuk-hint">
            {hint}
          </div>
        ) : null}
        {error ? <ErrorMessage id={`${id}-error`} prefix={errorPrefix} text={error} /> : null}
        <div className="govuk-date-input" id={id}>
          {parts.map(([part, width]) => (
            <div className="govuk-date-input__item" key={part}>
              <div className="govuk-form-group">
                <label className="govuk-label govuk-date-input__label" htmlFor={`${id}-${part}`}>
                  {labels[part]}
                </label>
                <input
                  className={cx('govuk-input govuk-date-input__input', `govuk-input--width-${width}`, bad(part) && 'govuk-input--error')}
                  id={`${id}-${part}`}
                  name={`${id}-${part}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete={birthday ? `bday-${part}` : undefined}
                  defaultValue={values[part]}
                />
              </div>
            </div>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

export function Radios({
  id,
  name = id,
  legend,
  hint,
  error,
  errorPrefix,
  items,
  value,
  heading = false,
  size = 'm',
  inline = false,
}: {
  id: string
  name?: string
  legend: string
  hint?: string
  error?: string
  errorPrefix: string
  items: { value: string; label: string; hint?: string }[]
  value?: string
  heading?: boolean
  size?: 's' | 'm' | 'l'
  inline?: boolean
}) {
  const describedBy = cx(hint && `${id}-hint`, error && `${id}-error`) || undefined
  return (
    <div className={cx('govuk-form-group', error && 'govuk-form-group--error')}>
      <fieldset className="govuk-fieldset" aria-describedby={describedBy}>
        <legend className={`govuk-fieldset__legend govuk-fieldset__legend--${size}`}>{heading ? <h1 className="govuk-fieldset__heading">{legend}</h1> : legend}</legend>
        {hint ? (
          <div id={`${id}-hint`} className="govuk-hint">
            {hint}
          </div>
        ) : null}
        {error ? <ErrorMessage id={`${id}-error`} prefix={errorPrefix} text={error} /> : null}
        <div className={cx('govuk-radios', inline && 'govuk-radios--inline')} data-module="govuk-radios">
          {items.map((item, i) => {
            const itemId = i === 0 ? id : `${id}-${i + 1}`
            return (
              <div className="govuk-radios__item" key={item.value}>
                <input
                  className="govuk-radios__input"
                  id={itemId}
                  name={name}
                  type="radio"
                  value={item.value}
                  defaultChecked={value === item.value}
                  aria-describedby={item.hint ? `${itemId}-item-hint` : undefined}
                />
                <label className="govuk-label govuk-radios__label" htmlFor={itemId}>
                  {item.label}
                </label>
                {item.hint ? (
                  <div id={`${itemId}-item-hint`} className="govuk-hint govuk-radios__hint">
                    {item.hint}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </fieldset>
    </div>
  )
}

export function Button({ children, secondary = false, warning = false, name, value, formAction }: { children: ReactNode; secondary?: boolean; warning?: boolean; name?: string; value?: string; formAction?: string }) {
  return (
    <button
      type="submit"
      className={cx('govuk-button', secondary && 'govuk-button--secondary', warning && 'govuk-button--warning')}
      data-module="govuk-button"
      name={name}
      value={value}
      formAction={formAction}
    >
      {children}
    </button>
  )
}

export function StartButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} prefetch={false} role="button" draggable="false" className="govuk-button govuk-button--start" data-module="govuk-button">
      {children}
      <svg className="govuk-button__start-icon" xmlns="http://www.w3.org/2000/svg" width="17.5" height="19" viewBox="0 0 33 40" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M0 0h13l20 20-20 20H0l20-20z" />
      </svg>
    </Link>
  )
}

export function WarningText({ text, label = 'Warning' }: { text: string; label?: string }) {
  return (
    <div className="govuk-warning-text">
      <span className="govuk-warning-text__icon" aria-hidden="true">
        !
      </span>
      <strong className="govuk-warning-text__text">
        <span className="govuk-visually-hidden">{label}</span>
        <Words text={text} />
      </strong>
    </div>
  )
}

export function Inset({ children }: { children: ReactNode }) {
  return <div className="govuk-inset-text">{children}</div>
}

export function Details({ summary, children, open = false }: { summary: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="govuk-details" open={open}>
      <summary className="govuk-details__summary">
        <span className="govuk-details__summary-text">{summary}</span>
      </summary>
      <div className="govuk-details__text">{children}</div>
    </details>
  )
}

export function SummaryList({ rows }: { rows: { key: ReactNode; value: ReactNode }[] }) {
  return (
    <dl className="govuk-summary-list">
      {rows.map((row, i) => (
        <div className="govuk-summary-list__row" key={i}>
          <dt className="govuk-summary-list__key">{row.key}</dt>
          <dd className="govuk-summary-list__value">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The blue "Important" banner, or the green one that confirms something worked. */
export function NotificationBanner({ title, success = false, children, id = 'govuk-notification-banner-title' }: { title: string; success?: boolean; children: ReactNode; id?: string }) {
  const inner = (
    <>
      <div className="govuk-notification-banner__header">
        <h2 className="govuk-notification-banner__title" id={id}>
          {title}
        </h2>
      </div>
      <div className="govuk-notification-banner__content">{children}</div>
    </>
  )
  return success ? (
    <FocusOnMount className="govuk-notification-banner govuk-notification-banner--success" role="alert" aria-labelledby={id} data-module="govuk-notification-banner">
      {inner}
    </FocusOnMount>
  ) : (
    <div className="govuk-notification-banner" role="region" aria-labelledby={id} data-module="govuk-notification-banner">
      {inner}
    </div>
  )
}

export function Tag({ children, colour }: { children: ReactNode; colour?: 'grey' | 'green' | 'teal' | 'turquoise' | 'purple' | 'magenta' | 'yellow' | 'orange' | 'red' | 'pink' }) {
  return <strong className={cx('govuk-tag', colour && `govuk-tag--${colour}`)}>{children}</strong>
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} prefetch={false} className="govuk-back-link">
      {children}
    </Link>
  )
}

export function Table({ caption, head, rows, captionSize = 'm' }: { caption?: string; head: ReactNode[]; rows: ReactNode[][]; captionSize?: 's' | 'm' | 'l' }) {
  return (
    <table className="govuk-table">
      {caption ? <caption className={`govuk-table__caption govuk-table__caption--${captionSize}`}>{caption}</caption> : null}
      <thead className="govuk-table__head">
        <tr className="govuk-table__row">
          {head.map((h, i) => (
            <th scope="col" className="govuk-table__header" key={i}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="govuk-table__body">
        {rows.map((row, i) => (
          <tr className="govuk-table__row" key={i}>
            {row.map((cell, j) =>
              j === 0 ? (
                <th scope="row" className="govuk-table__header" key={j}>
                  {cell}
                </th>
              ) : (
                <td className="govuk-table__cell" key={j}>
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
