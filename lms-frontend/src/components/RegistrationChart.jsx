import { useState } from 'react'

const categoriesPerPage = 8
const numberFormat = new Intl.NumberFormat()

function LeadingCategories({ categories, highest }) {
  const leaders = categories.filter(({ count }) => count === highest)
  const descriptions = leaders.map(({ label }, index) => (
    <span key={label}><span className="chart-label">{label}</span>{index < leaders.length - 1 ? ', ' : ''}</span>
  ))
  const count = `${numberFormat.format(highest)} ${highest === 1 ? 'registration' : 'registrations'}`

  if (leaders.length > 3) {
    return (
      <details className="chart-leaders">
        <summary>{numberFormat.format(leaders.length)} categories tied for highest · {count} each</summary>
        <p>{descriptions}</p>
      </details>
    )
  }
  return (
    <p className="chart-leaders">
      <strong>{leaders.length > 1 ? 'Tied for highest' : 'Highest'}</strong>
      {' '}{descriptions} · {count}{leaders.length > 1 ? ' each' : ''}
    </p>
  )
}

export default function RegistrationChart({ dimension, categories }) {
  const [page, setPage] = useState(0)
  const title = `Registrations by ${dimension}`
  const highest = categories[0]?.count ?? 0
  const lastPage = Math.max(0, Math.ceil(categories.length / categoriesPerPage) - 1)
  const visible = categories.slice(page * categoriesPerPage, (page + 1) * categoriesPerPage)

  function move(direction) {
    setPage((current) => Math.max(0, Math.min(lastPage, current + direction)))
  }

  return (
    <section className={`registration-chart registration-chart-${dimension}`} aria-labelledby={`registrations-by-${dimension}`}>
      <h2 id={`registrations-by-${dimension}`}>{title}</h2>
      {categories.length === 0 ? <p className="chart-empty">No {dimension} counts to show.</p> : (
        <>
          <LeadingCategories categories={categories} highest={highest} />
          <ol className="chart-bars" start={page * categoriesPerPage + 1} aria-label={`${title} bar chart`}>
            {visible.map(({ label, count }) => (
              <li key={label} className="chart-bar-row">
                <div className="chart-bar-heading">
                  <span className="chart-label">{label}</span>
                  <strong className="chart-value">{numberFormat.format(count)}</strong>
                </div>
                <div className="chart-track" aria-hidden="true">
                  <div className="chart-fill" style={{ '--bar-size': `${count / highest * 100}%` }} />
                </div>
              </li>
            ))}
          </ol>
          {lastPage > 0 && (
            <div className="chart-pagination" role="group" aria-label={`${dimension} chart pages`}>
              <button
                type="button"
                className="button"
                aria-label={`Previous ${dimension} chart page`}
                aria-disabled={page === 0}
                onClick={() => move(-1)}
              >←</button>
              <span role="status">Page {page + 1} of {lastPage + 1}</span>
              <button
                type="button"
                className="button"
                aria-label={`Next ${dimension} chart page`}
                aria-disabled={page === lastPage}
                onClick={() => move(1)}
              >→</button>
            </div>
          )}
          <details className="chart-table">
            <summary>View {dimension} data table</summary>
            <div className="chart-table-scroll" tabIndex={0} role="region" aria-label={`${title} data table`}>
              <table aria-label={`All ${dimension} registration counts`}>
                <thead>
                  <tr><th scope="col">{dimension === 'course' ? 'Course' : 'Location'}</th><th scope="col">Registrations</th></tr>
                </thead>
                <tbody>
                  {categories.map(({ label, count }) => (
                    <tr key={label}>
                      <th scope="row" className="chart-label">{label}</th>
                      <td>{numberFormat.format(count)}{count === highest && <span className="chart-table-highest">Highest</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  )
}
