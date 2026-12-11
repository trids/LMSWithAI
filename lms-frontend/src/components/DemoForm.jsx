import { useState } from 'react'
import { useLanguage } from '../i18n/locale.js'

function getError(input, field) {
  if (!input.value.trim()) return field.requiredMessage
  if (input.validity.typeMismatch) return 'Enter an email address like name@example.com.'
  return ''
}

export default function DemoForm({ id, fields, notice, action, success }) {
  const { t } = useLanguage()
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState('')

  function handleChange(event) {
    const { name } = event.target
    setFeedback('')
    if (errors[name]) setErrors({ ...errors, [name]: '' })
  }

  function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const invalid = fields.flatMap((field) => {
      const input = form.elements.namedItem(field.name)
      const error = getError(input, field)
      return error ? [[field.name, error]] : []
    })
    setErrors(Object.fromEntries(invalid))

    if (invalid.length) {
      setFeedback('Check the highlighted fields and try again.')
      window.requestAnimationFrame(() => form.elements.namedItem(invalid[0][0]).focus())
      return
    }
    form.reset()
    setFeedback(success)
  }

  return (
    <form
      className="demo-form"
      noValidate
      onSubmit={handleSubmit}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-notice`}
    >
      <p className="form-notice" id={`${id}-notice`}>{t(notice)}</p>
      <div className="form-fields">
        {fields.map((field) => {
          const fieldId = `${id}-${field.name}`
          const error = errors[field.name]
          const attrs = {
            id: fieldId,
            name: field.name,
            required: true,
            onChange: handleChange,
            'aria-describedby': error ? `${fieldId}-error` : undefined,
            'aria-invalid': error ? true : undefined,
          }

          return (
            <div className={`form-field${field.multiline ? ' field-wide' : ''}`} key={field.name}>
              <label htmlFor={fieldId}>{t(field.label)}</label>
              {field.multiline ? (
                <textarea {...attrs} rows={5} />
              ) : (
                <input {...attrs} type={field.type || 'text'} autoComplete={field.autoComplete} />
              )}
              {error && <p className="field-error" id={`${fieldId}-error`}>{t(error)}</p>}
            </div>
          )
        })}
      </div>
      <button type="submit" className="button button-ink">
        {t(action)} <span aria-hidden="true">↗</span>
      </button>
      <p className="form-feedback" role="status">{t(feedback)}</p>
    </form>
  )
}
