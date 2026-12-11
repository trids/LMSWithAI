import { useEffect, useRef, useState } from 'react'
import { fetchSampleUsers } from '../api/sampleUsers.js'
import Emphasis from '../i18n/Emphasis.jsx'
import { useLanguage } from '../i18n/locale.js'
import './ExternalData.css'

function SampleUsersTable({ users }) {
  const { t } = useLanguage()
  return (
    <div className="external-data-scroll" role="region" aria-label={t('Sample user table scroll area')} tabIndex={0}>
      <table className="external-data-table" aria-label={t('Sample users from JSONPlaceholder')}>
        <thead>
          <tr>
            <th scope="col">{t('Name')}</th>
            <th scope="col">{t('Username')}</th>
            <th scope="col">{t('Email')}</th>
            <th scope="col">{t('Phone')}</th>
            <th scope="col">{t('Company')}</th>
          </tr>
        </thead>
        <tbody>
          {users.map(({ id, name, username, email, phone, company }) => (
            <tr key={id}>
              <th scope="row">{name}</th>
              <td>{username}</td>
              <td>{email}</td>
              <td>{phone}</td>
              <td>{company}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function statusMessage(status, count) {
  if (status === 'loading') return 'Loading sample users…'
  if (status === 'error') return 'Could not load sample users. Check your connection and try again.'
  if (count === 0) return 'The external API returned no sample users.'
  return count === 1 ? 'Showing {count} sample user.' : 'Showing {count} sample users.'
}

export default function ExternalData() {
  const { t } = useLanguage()
  const [attempt, setAttempt] = useState(0)
  const [{ status, users }, setResult] = useState({ status: 'loading', users: [] })
  const statusRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    fetchSampleUsers(controller.signal).then(
      (users) => {
        if (!controller.signal.aborted) setResult({ status: 'ready', users })
      },
      () => {
        if (!controller.signal.aborted) setResult({ status: 'error', users: [] })
      },
    )

    return () => controller.abort()
  }, [attempt])

  function retry() {
    statusRef.current.focus()
    setResult({ status: 'loading', users: [] })
    setAttempt((previous) => previous + 1)
  }

  return (
    <section id="external-data" className="section external-data" tabIndex={-1} aria-labelledby="external-data-title">
      <div className="container">
        <header className="section-intro">
          <h2 id="external-data-title"><Emphasis text="External |Data|" /></h2>
          <p>{t('This table shows sample users from the external JSONPlaceholder API.')}</p>
        </header>
        <div className="external-data-panel">
          <div className="external-data-feedback">
            <p ref={statusRef} role="status" tabIndex={-1}>{t(statusMessage(status, users.length), { count: users.length })}</p>
            {users.length > 0 && <p className="external-data-scroll-hint">{t('Scroll sideways for more columns.')}</p>}
          </div>
          {status === 'error' && <button type="button" className="button" onClick={retry}>{t('Retry')}</button>}
          {users.length > 0 && <SampleUsersTable users={users} />}
        </div>
      </div>
    </section>
  )
}
