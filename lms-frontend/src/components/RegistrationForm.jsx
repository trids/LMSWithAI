import axios from 'axios'
import { useRef, useState } from 'react'
import { registrationCourses } from '../data/courses.js'
import { registrationLimits, registrationPasswordMaxLength, registrationUserTypes, validateRegistration } from '../data/registration.js'
import { useLanguage } from '../i18n/locale.js'

const fields = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    hint: `Use up to ${registrationPasswordMaxLength} characters.`,
  },
  { name: 'requestedUserType', label: 'User Type', hint: 'Your selection is recorded as a request.' },
  { name: 'course', label: 'Course', wide: true },
  { name: 'location', label: 'Location (optional)', rows: 4, wide: true },
  { name: 'remark', label: 'Remark (optional)', rows: 3, wide: true },
]

export default function RegistrationForm({ selectedCourse, onCourseChange }) {
  const { t } = useLanguage()
  const [validation, setValidation] = useState({ errors: {}, course: '' })
  const [feedback, setFeedback] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const inFlight = useRef(false)
  const attempt = useRef(null)

  function reportFieldErrors(form, errors, course) {
    setValidation({ errors, course })
    setFeedback({ message: 'Check the highlighted fields and try again.' })
    const first = fields.find(({ name }) => errors[name])
    if (first) window.requestAnimationFrame(() => form.elements.namedItem(first.name).focus())
  }

  function handleChange(event) {
    const { name } = event.target
    setFeedback(null)
    setValidation((previous) => previous.errors[name]
      ? { ...previous, errors: { ...previous.errors, [name]: undefined } }
      : previous)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (inFlight.current) return
    const form = event.currentTarget
    const { values, errors } = validateRegistration(Object.fromEntries(new FormData(form)))
    if (Object.keys(errors).length > 0) {
      reportFieldErrors(form, errors, values.course)
      return
    }

    inFlight.current = true
    setIsSubmitting(true)
    setValidation({ errors: {}, course: values.course })
    setFeedback({ message: 'Submitting registration…' })

    try {
      // Keep the retry reference without saving a second copy of the password.
      const payload = new TextEncoder().encode(JSON.stringify(values))
      const digest = await crypto.subtle.digest('SHA-256', payload)
      const fingerprint = btoa(String.fromCharCode(...new Uint8Array(digest)))
      if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() }

      const { data } = await axios.post('/api/v1/registrations', values, {
        headers: { 'Idempotency-Key': attempt.current.key },
        timeout: 12000,
      })
      if (typeof data?.registrationId !== 'string' || !data.registrationId) throw new Error('Missing registration reference')

      form.reset()
      onCourseChange('')
      attempt.current = null
      setFeedback({ message: 'Registration submitted. Your reference is {reference}.', values: { reference: data.registrationId } })
    } catch (error) {
      const response = error.response
      const fieldErrors = Object.fromEntries(fields.flatMap(({ name }) => {
        const message = response?.data?.errors?.[name]
        return typeof message === 'string' ? [[name, message]] : []
      }))
      if (response?.status === 422 && Object.keys(fieldErrors).length > 0) {
        reportFieldErrors(form, fieldErrors, values.course)
      } else {
        if (response?.status === 409) attempt.current = null
        setFeedback({ message: 'Could not submit your registration. Your details are still here. Please try again.' })
      }
    } finally {
      inFlight.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <form
      className="registration-form"
      method="post"
      noValidate
      onSubmit={handleSubmit}
      onChange={handleChange}
      aria-labelledby="registration-title"
      aria-describedby="registration-notice"
    >
      <p id="registration-notice" className="form-notice">
        {t('Location and remark are optional. Your details are saved as a course registration request.')}
      </p>
      <fieldset className="form-fields registration-fields" disabled={isSubmitting}>
        {fields.map((field) => {
          const { name, label, hint, rows, wide } = field
          const id = `registration-${name}`
          const error = name === 'course' && selectedCourse !== validation.course ? undefined : validation.errors[name]
          const description = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
          const attributes = {
            id,
            name,
            required: !rows,
            'aria-invalid': error ? true : undefined,
            'aria-describedby': description || undefined,
          }
          return (
            <div className={`form-field${wide ? ' field-wide' : ''}`} key={name}>
              <label htmlFor={id}>{t(label)}</label>
              {name === 'course' ? (
                <select {...attributes} value={selectedCourse} onChange={(event) => onCourseChange(event.target.value)}>
                  <option value="">{t('Choose a course')}</option>
                  {registrationCourses.map((course) => <option key={course.id} value={course.id} lang="en">{course.name}</option>)}
                </select>
              ) : name === 'requestedUserType' ? (
                <select {...attributes} defaultValue="">
                  <option value="">{t('Choose a user type')}</option>
                  {registrationUserTypes.map(({ id, label }) => (
                    <option key={id} value={id}>{t(label)}</option>
                  ))}
                </select>
              ) : rows ? (
                <textarea {...attributes} rows={rows} maxLength={registrationLimits[name]} />
              ) : (
                <input {...attributes} type={field.type} autoComplete={field.autoComplete} maxLength={registrationLimits[name]} />
              )}
              {hint && <p className="field-hint" id={`${id}-hint`}>{t(hint)}</p>}
              {error && <p className="field-error" id={`${id}-error`}>{t(error)}</p>}
            </div>
          )
        })}
      </fieldset>
      <button type="submit" className="button button-ink" disabled={isSubmitting}>
        {t(isSubmitting ? 'Submitting…' : 'Submit registration')} <span aria-hidden="true">↗</span>
      </button>
      <p className="form-feedback" role="status">{feedback && t(feedback.message, feedback.values)}</p>
    </form>
  )
}
