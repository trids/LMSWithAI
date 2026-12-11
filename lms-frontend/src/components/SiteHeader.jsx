import { useLayoutEffect, useRef, useState } from 'react'
import CoursesNavigation from './CoursesNavigation.jsx'
import SignInDialog from './SignInDialog.jsx'
import { languages, useLanguage } from '../i18n/locale.js'

const links = [
  ['home', 'Home'],
  ['courses', 'Courses'],
  ['registration', 'Registration'],
  ['external-data', 'External Data'],
  ['trending-topics', 'Trending Topics'],
  ['contact', 'Contact Us'],
]

function compactViewport(language) {
  return window.matchMedia(language === 'en' ? '(max-width: 900px)' : '(max-width: 1200px)')
}

export default function SiteHeader({ page = 'home', showSignIn = true }) {
  const { language, selectLanguage, t } = useLanguage()
  const [compact, setCompact] = useState(() => compactViewport(language).matches)
  const [isOpen, setIsOpen] = useState(false)
  const toggleRef = useRef(null)
  const home = page === 'home' ? '' : '/'

  useLayoutEffect(() => {
    const viewport = compactViewport(language)
    function update({ matches }) {
      setCompact(matches)
      if (!matches) setIsOpen(false)
    }
    update(viewport)
    viewport.addEventListener('change', update)
    return () => viewport.removeEventListener('change', update)
  }, [language])

  function closeOnEscape(event) {
    if (event.key !== 'Escape' || !isOpen) return
    setIsOpen(false)
    toggleRef.current.focus()
  }

  return (
    <header className="site-header" data-compact={compact} onKeyDown={closeOnEscape}>
      <div className="container header-inner">
        <a className="brand" href={`${home}#home`} aria-label={t('LMS home')} onClick={() => setIsOpen(false)}>
          LMS<span>.</span>
        </a>
        <button
          className="menu-toggle"
          type="button"
          ref={toggleRef}
          aria-expanded={isOpen}
          aria-controls="primary-navigation"
          onClick={() => setIsOpen(!isOpen)}
        >
          {t(isOpen ? 'Close' : 'Menu')}
          <span aria-hidden="true">{isOpen ? '×' : '+'}</span>
        </button>
        <nav id="primary-navigation" className="primary-navigation" aria-label={t('Main navigation')} data-open={isOpen}>
          {links.map(([id, label]) => {
            if (id === 'courses') {
              return (
                <CoursesNavigation
                  key={isOpen ? 'compact-courses' : id}
                  catalogHref={`${home}#courses`}
                  onCatalogSelect={() => setIsOpen(false)}
                />
              )
            }
            const isTrendingLink = id === 'trending-topics'
            return (
              <a
                key={id}
                href={isTrendingLink ? '/trending-topics' : `${home}#${id}`}
                aria-current={isTrendingLink && page === 'trending' ? 'page' : undefined}
                onClick={() => setIsOpen(false)}
              >
                {t(label)}
              </a>
            )
          })}
          {page === 'home' && (
            <div className="nav-language">
              <select
                className="form-select"
                aria-label={t('Language')}
                value={language}
                onChange={({ target: { value } }) => {
                  if (!compact && compactViewport(value).matches) setIsOpen(true)
                  selectLanguage(value)
                }}
              >
                {languages.map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
              </select>
            </div>
          )}
        </nav>
        {showSignIn && <SignInDialog onOpen={() => setIsOpen(false)} />}
      </div>
    </header>
  )
}
