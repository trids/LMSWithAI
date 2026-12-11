import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { authRequestHeaders, roleDashboards, signInError, validateSignIn } from '../data/auth.js'
import { registrationUserTypes } from '../data/registration.js'
import { useLanguage } from '../i18n/locale.js'
import './SignInDialog.css'

export default function SignInDialog({ onOpen }) {
  const { t } = useLanguage()
  const trigger = useRef(null)
  const dialog = useRef(null)
  const form = useRef(null)
  const attempt = useRef(null)
  const [feedback, setFeedback] = useState('')
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState(false)

  function open() {
    onOpen()
    dialog.current.showModal()
    form.current.elements.email.focus()
  }

  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.get('signin') !== '1') return
    dialog.current.showModal()
    form.current.elements.email.focus()
    url.searchParams.delete('signin')
    window.history.replaceState(window.history.state, '', url)
  }, [])

  function close(destination = '') {
    if (attempt.current) attempt.current.cancelled = true
    dialog.current.close(destination)
  }

  function handleClose(event) {
    const registration = event.currentTarget.returnValue === 'registration'
    form.current.reset()
    setErrors({})
    setFeedback('')
    if (registration) {
      const section = document.getElementById('registration')
      if (section) {
        window.location.hash = 'registration'
        section.focus()
      } else window.location.assign('/#registration')
    } else trigger.current.focus()
  }

  function trapFocus(event) {
    if (event.key !== 'Tab') return
    const controls = [...event.currentTarget.querySelectorAll('button, input, select, a[href]')]
      .filter((control) => !control.matches(':disabled'))
    const first = controls[0]
    const last = controls.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (attempt.current) return
    const { errors: invalid, ...credentials } = validateSignIn(Object.fromEntries(new FormData(event.currentTarget)))
    const firstError = Object.keys(invalid)[0]
    setErrors(invalid)
    setFeedback('')
    if (firstError) {
      form.current.elements.namedItem(firstError).focus()
      return
    }
    const { protocol, hostname } = window.location
    if (import.meta.env.PROD && protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
      setFeedback('Open the LMS over HTTPS to sign in.')
      return
    }

    const current = { cancelled: false }
    attempt.current = current
    setPending(true)
    try {
      const { data } = await axios.post('/api/v1/auth/sign-in', credentials, {
        headers: authRequestHeaders, timeout: 12000,
      })
      if (!Object.hasOwn(roleDashboards, data?.role)) throw new Error('Unexpected sign-in response')
      if (current.cancelled) {
        await axios.post('/api/v1/auth/sign-out', null, { headers: authRequestHeaders, timeout: 12000 })
      } else window.location.assign(roleDashboards[data.role].path)
    } catch (error) {
      if (!current.cancelled) {
        setFeedback(error.response?.status === 401 ? signInError : 'Could not sign in right now. Please try again.')
      }
    } finally {
      attempt.current = null
      setPending(false)
    }
  }

  function field(name) {
    return {
      id: 'signin-' + name,
      name,
      required: true,
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? 'signin-' + name + '-error' : undefined,
    }
  }

  function fieldError(name) {
    return errors[name] && <p className="field-error" id={'signin-' + name + '-error'}>{t(errors[name])}</p>
  }

  return (
    <>
      <button className="button header-action" type="button" ref={trigger} aria-haspopup="dialog" onClick={open}>{t('Sign in')}</button>
      <dialog
        ref={dialog}
        className="signin-dialog"
        aria-labelledby="signin-title"
        onClose={handleClose}
        onKeyDown={trapFocus}
        onCancel={(event) => {
          event.preventDefault()
          close()
        }}
      >
        <div className="signin-heading">
          <h2 id="signin-title">{t('Sign in')}</h2>
          <button className="button" type="button" onClick={() => close()}>{t('Close')}</button>
        </div>
        <form ref={form} method="post" noValidate onSubmit={submit} aria-label={t('Sign in')}>
          <fieldset className="signin-fields" disabled={pending}>
            <div className="form-field">
              <label htmlFor="signin-email">{t('Email')}</label>
              <input {...field('email')} type="email" autoComplete="username" maxLength={254} />
              {fieldError('email')}
            </div>
            <div className="form-field">
              <label htmlFor="signin-password">{t('Password')}</label>
              <input {...field('password')} type="password" autoComplete="current-password" maxLength={256} />
              {fieldError('password')}
            </div>
            <div className="form-field">
              <label htmlFor="signin-role">{t('User Type')}</label>
              <select {...field('role')} defaultValue="">
                <option value="">{t('Choose a user type')}</option>
                {registrationUserTypes.map(({ id, label }) => <option key={id} value={id}>{t(label)}</option>)}
              </select>
              {fieldError('role')}
            </div>
          </fieldset>
          <button className="button button-ink" type="submit" disabled={pending}>
            {t(pending ? 'Signing in…' : 'Sign in')}
          </button>
          <p className="form-feedback" role="status">{t(pending ? 'Signing in…' : feedback)}</p>
        </form>
        <p>
          {t('New user?')}{' '}<a className="text-link" href="/#registration" onClick={(event) => {
            event.preventDefault()
            close('registration')
          }}>{t('Register')}</a>
        </p>
      </dialog>
    </>
  )
}
