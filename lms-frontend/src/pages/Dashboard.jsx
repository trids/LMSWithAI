import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import RegistrationChart from '../components/RegistrationChart.jsx'
import SiteFooter from '../components/SiteFooter.jsx'
import SiteHeader from '../components/SiteHeader.jsx'
import './Dashboard.css'

const formatCount = new Intl.NumberFormat()

function RegistrationDashboard() {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })
  const statusRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const { data } = await axios.get('/api/v1/dashboard/registrations', {
          signal: controller.signal,
          timeout: 10000,
        })
        if (!Number.isSafeInteger(data?.total) || !Array.isArray(data.byCourse) || !Array.isArray(data.byLocation)) {
          throw new Error('Unexpected dashboard response')
        }
        if (!controller.signal.aborted) setResult({ status: 'ready', data })
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' })
      }
    }

    void load()
    return () => controller.abort()
  }, [attempt])

  function retry() {
    statusRef.current.focus()
    setResult({ status: 'loading' })
    setAttempt((current) => current + 1)
  }

  const { status, data } = result
  let message = ''
  if (status === 'loading') message = 'Loading registration counts…'
  else if (status === 'error') message = 'Could not load registration counts. Please try again.'
  else if (data.total === 0) message = 'No registrations yet. The charts will populate when registrations are submitted.'

  return (
    <>
      <section className="dashboard-intro" aria-labelledby="dashboard-title">
        <div className="container dashboard-intro-inner">
          <div>
            <h1 id="dashboard-title">Registration <em>dashboard.</em></h1>
            <p>Compare all-time registration counts by course and location.</p>
          </div>
          <div className="dashboard-total">
            <span className="eyebrow">Total registrations</span>
            <strong>{data ? formatCount.format(data.total) : '—'}</strong>
          </div>
        </div>
      </section>
      <div className="container dashboard-main">
        <p
          className={message ? 'dashboard-status' : 'dashboard-announcement'}
          role="status"
          tabIndex={-1}
          ref={statusRef}
        >
          {message || `${formatCount.format(data.total)} registrations loaded.`}
        </p>
        {status === 'error' && <button className="button button-ink" type="button" onClick={retry}>Retry</button>}
        {data?.total > 0 && (
          <div className="dashboard-charts">
            <RegistrationChart dimension="course" categories={data.byCourse} />
            <RegistrationChart dimension="location" categories={data.byLocation} />
          </div>
        )}
      </div>
    </>
  )
}

export default function Dashboard() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader page="dashboard" />
      <main id="main-content" tabIndex={-1}>
        <RegistrationDashboard />
      </main>
      <SiteFooter page="dashboard" />
    </>
  )
}
