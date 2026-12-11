import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import SiteFooter from '../components/SiteFooter.jsx'
import SiteHeader from '../components/SiteHeader.jsx'
import { authRequestHeaders, roleDashboards, signInUrl } from '../data/auth.js'
import './Dashboard.css'

export default function RoleDashboard({ role }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })
  const [signOutError, setSignOutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const signOutPending = useRef(false)
  const heading = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const { data } = await axios.get('/api/v1/dashboards/' + role, {
          signal: controller.signal, timeout: 10000,
        })
        if (typeof data?.title !== 'string' || typeof data?.message !== 'string') throw new Error('Unexpected dashboard response')
        if (!controller.signal.aborted) setResult({ status: 'ready', data })
      } catch (error) {
        if (controller.signal.aborted) return
        const { status, data } = error.response ?? {}
        if (status === 401) window.location.replace(signInUrl)
        else if (status === 403 && Object.hasOwn(roleDashboards, data?.role)) window.location.replace(roleDashboards[data.role].path)
        else setResult({ status: 'error' })
      }
    }

    void load()
    return () => controller.abort()
  }, [attempt, role])

  useEffect(() => {
    if (result.status === 'ready') heading.current.focus()
  }, [result.status])

  useEffect(() => {
    function revalidate(event) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', revalidate)
    return () => window.removeEventListener('pageshow', revalidate)
  }, [])

  async function signOut() {
    if (signOutPending.current) return
    signOutPending.current = true
    setSigningOut(true)
    setSignOutError('')
    try {
      await axios.post('/api/v1/auth/sign-out', null, { headers: authRequestHeaders, timeout: 10000 })
      window.location.replace(signInUrl)
    } catch {
      setSignOutError('Could not sign out. Please try again.')
      setSigningOut(false)
      signOutPending.current = false
    }
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader page="role-dashboard" showSignIn={false} />
      <main id="main-content" tabIndex={-1} className="dashboard-intro">
        <div className="container dashboard-main">
          {result.status === 'loading' && <p role="status">Loading dashboard…</p>}
          {result.status === 'error' && (
            <>
              <p role="status">Could not load the dashboard. Please try again.</p>
              <button className="button button-ink" type="button" onClick={() => {
                setResult({ status: 'loading' })
                setAttempt((previous) => previous + 1)
              }}>Retry</button>
            </>
          )}
          {result.status === 'ready' && (
            <>
              <h1 ref={heading} tabIndex={-1}>{result.data.title}</h1>
              <p>{result.data.message}</p>
            </>
          )}
          <div className="actions">
            <button className="button button-ink" type="button" onClick={signOut} disabled={signingOut}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
          <p className="form-feedback" role="status">{signingOut ? 'Signing out…' : signOutError}</p>
        </div>
      </main>
      <SiteFooter page="role-dashboard" />
    </>
  )
}
