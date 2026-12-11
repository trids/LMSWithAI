import { useEffect, useRef, useState } from 'react'
import { articleSampleSize, fetchTrendingTopics } from '../api/trendingTopics.js'
import deskImage from '../assets/trending-desk.webp'
import SiteFooter from '../components/SiteFooter.jsx'
import SiteHeader from '../components/SiteHeader.jsx'
import './TrendingTopics.css'

const periods = [7, 30]

function postCount(count) {
  return `${count} ${count === 1 ? 'post' : 'posts'}`
}

function TopicResults({ topics }) {
  const [leadingTopic, ...otherTopics] = topics
  return (
    <div className="topic-results">
      <article className="topic-lead">
        <p className="eyebrow">Top topic</p>
        <h3>{leadingTopic.name}</h3>
        <p className="topic-description">{leadingTopic.description}</p>
        <p className="topic-count">{postCount(leadingTopic.count)} in the sample</p>
        <a
          className="button button-ink"
          href={leadingTopic.url}
        >
          Explore {leadingTopic.name} on DEV <span aria-hidden="true">↗</span>
        </a>
      </article>
      {otherTopics.length > 0 && (
        <ol className="topic-list" start={2} aria-label="More trending topics">
          {otherTopics.map((topic, index) => (
            <li key={topic.tag}>
              <a href={topic.url} className="topic-list-link">
                <span className="topic-rank" aria-hidden="true">{String(index + 2).padStart(2, '0')}</span>
                <span className="topic-name">{topic.name}</span>
                <span className="topic-count">{postCount(topic.count)}</span>
                <span className="topic-arrow" aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function FeedStatus({ status, count }) {
  if (status === 'loading') return 'Loading trending topics…'
  if (status === 'error') return 'Could not load topics from DEV Community. Try again in a moment.'
  if (count === 0) return 'No matching topics for this period. Try another date range.'
  return `Showing ${count} ${count === 1 ? 'topic' : 'topics'}.`
}

function TopicFeed() {
  const [days, setDays] = useState(periods[0])
  const [attempt, setAttempt] = useState(0)
  const [{ status, topics }, setResult] = useState({ status: 'loading', topics: [] })
  const statusRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchTrendingTopics(days, controller.signal).then(
      (topics) => {
        if (!controller.signal.aborted) setResult({ status: 'ready', topics })
      },
      () => {
        if (!controller.signal.aborted) setResult({ status: 'error', topics: [] })
      },
    )
    return () => controller.abort()
  }, [days, attempt])

  function changePeriod(nextDays) {
    if (nextDays === days) return
    setResult({ status: 'loading', topics: [] })
    setDays(nextDays)
  }

  function retry() {
    statusRef.current.focus()
    setResult({ status: 'loading', topics: [] })
    setAttempt((previous) => previous + 1)
  }

  return (
    <section id="topic-feed" className="section trending-feed" tabIndex={-1} aria-labelledby="topic-feed-title">
      <div className="container">
        <div className="trending-feed-header">
          <div className="section-intro">
            <h2 id="topic-feed-title">Explore the <em>feed.</em></h2>
            <p>
              Topics are ranked by how often they appear in up to {articleSampleSize} popular posts from{' '}
              <a href="https://dev.to/">DEV Community</a>.
            </p>
          </div>
          <div className="trending-periods" role="group" aria-label="Topic date range">
            {periods.map((period) => (
              <button
                key={period}
                className="variant"
                type="button"
                aria-pressed={days === period}
                onClick={() => changePeriod(period)}
              >
                Last {period} days
              </button>
            ))}
          </div>
        </div>
        <p className="trending-status" role="status" tabIndex={-1} ref={statusRef}>
          <FeedStatus status={status} count={topics.length} />
        </p>
        {status === 'error' && <button type="button" className="button" onClick={retry}>Retry</button>}
        {topics.length > 0 && <TopicResults topics={topics} />}
      </div>
    </section>
  )
}

export default function TrendingTopics() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader page="trending" />
      <main id="main-content" tabIndex={-1}>
        <section className="trending-hero" aria-labelledby="trending-title">
          <div className="container trending-hero-inner">
            <div className="trending-hero-copy">
              <p className="eyebrow">Developer reading list</p>
              <h1 id="trending-title">Trending <em>Topics</em></h1>
              <p>See what developers are writing about and find something new to learn.</p>
              <a className="button button-ink" href="#topic-feed">
                Browse topics <span aria-hidden="true">↓</span>
              </a>
            </div>
            <figure className="trending-art" aria-hidden="true">
              <img src={deskImage} alt="" width="1200" height="800" fetchPriority="high" />
            </figure>
          </div>
        </section>
        <TopicFeed />
      </main>
      <SiteFooter page="trending" />
    </>
  )
}
