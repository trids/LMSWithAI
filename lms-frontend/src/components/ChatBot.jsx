import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/locale.js'
import './ChatBot.css'

const defaultError = 'Could not send your question. Please try again.'

function ChatCitation({ document, page, quote, title, blocks }) {
  const { t } = useLanguage()
  return (
    <figure className="chat-citation">
      {title && <h3>{title}</h3>}
      <blockquote>
        {blocks?.length ? blocks.map(({ label, text, bullet }, index) => (
          <p className={bullet ? 'chat-evidence-bullet' : undefined} key={text + index}>
            {label && <><strong>{label}</strong>{' — '}</>}
            {text}
          </p>
        )) : <p>{quote}</p>}
      </blockquote>
      <figcaption>{document}{page ? ' · ' + t('Page {page}', { page }) : ''}</figcaption>
    </figure>
  )
}

export default function ChatBot() {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [turns, setTurns] = useState([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const launcher = useRef(null)
  const input = useRef(null)
  const transcript = useRef(null)
  const inFlight = useRef(false)
  const nextId = useRef(0)

  useEffect(() => {
    if (open) input.current.focus()
  }, [open])

  useEffect(() => {
    const log = transcript.current
    const latest = log?.querySelector('.chat-turn:last-child')
    if (latest) log.scrollTop += latest.getBoundingClientRect().top - log.getBoundingClientRect().top
  }, [open, turns])

  function close() {
    setOpen(false)
    launcher.current.focus()
  }

  async function sendQuestion() {
    const submitted = question.trim()
    if (!submitted || inFlight.current) return
    inFlight.current = true
    setPending(true)
    setError('')

    try {
      const { data } = await axios.post('/api/v1/chat', { question: submitted }, {
        headers: { 'X-LMS-Chat': '1' },
        timeout: 25000,
      })
      if (typeof data?.message !== 'string' || !Array.isArray(data.sources)
        || data.sources.some((source) => typeof source?.document !== 'string' || typeof source.quote !== 'string'
          || (source.page !== null && !Number.isSafeInteger(source.page)))) {
        throw new Error('Unexpected chatbot response')
      }
      const turn = { id: nextId.current++, question: submitted, message: data.message, sources: data.sources }
      setTurns((previous) => [...previous.slice(-19), turn])
      setQuestion('')
    } catch (failure) {
      const message = failure.response?.data?.message
      setError(typeof message === 'string' && message ? message : defaultError)
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return (
    <div className="lms-chat">
      <button
        className="chat-launcher"
        type="button"
        ref={launcher}
        aria-label={t(open ? 'Close LMS chatbot' : 'Open LMS chatbot')}
        aria-expanded={open}
        aria-controls={open ? 'lms-chat-panel' : undefined}
        onClick={open ? close : () => setOpen(true)}
      >
        <span className="chat-symbol" aria-hidden="true">···</span>
      </button>
      {open && (
        <dialog
          className="chat-panel"
          id="lms-chat-panel"
          aria-labelledby="lms-chat-title"
          open
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return
            event.preventDefault()
            close()
          }}
        >
          <div className="chat-header">
            <h2 id="lms-chat-title">{t('LMS chatbot')}</h2>
            <button className="chat-close" type="button" aria-label={t('Close chat window')} onClick={close}>{t('Close')}</button>
          </div>
          <div className="chat-transcript" role="log" aria-label={t('Chat messages')} tabIndex={0} ref={transcript}>
            {turns.length === 0 && <p>{t('Ask about LMS courses, features, or technology.')}</p>}
            {turns.map((turn) => (
              <article className="chat-turn" key={turn.id}>
                <p className="chat-question">{turn.question}</p>
                <div className="chat-answer">
                  {turn.message && <p>{turn.message}</p>}
                  {turn.sources.map((source) => (
                    <ChatCitation key={JSON.stringify([source.document, source.page, source.quote])} {...source} />
                  ))}
                </div>
              </article>
            ))}
          </div>
          <form className="chat-form" onSubmit={(event) => {
            event.preventDefault()
            void sendQuestion()
          }}>
            <label htmlFor="lms-chat-question">{t('Your question')}</label>
            <div className="row">
              <div className="col-12 col-sm">
                <input
                  className="form-control"
                  id="lms-chat-question"
                  type="text"
                  ref={input}
                  value={question}
                  maxLength={500}
                  required
                  readOnly={pending}
                  autoComplete="off"
                  onChange={(event) => {
                    setQuestion(event.target.value)
                    setError('')
                  }}
                />
              </div>
              <div className="col-12 col-sm-auto">
                <button className="chat-send" type="submit" disabled={pending || !question.trim()}>{t('Send')}</button>
              </div>
            </div>
            <p className={error ? 'chat-error' : 'chat-status'} role="status">
              {t(pending ? 'Looking up your question…' : error)}
            </p>
            {error && <button className="chat-retry" type="button" onClick={() => {
              input.current.focus()
              void sendQuestion()
            }}>{t('Retry')}</button>}
          </form>
        </dialog>
      )}
    </div>
  )
}
