import { Fragment, useEffect, useRef, useState } from 'react'
import { courseStacks } from '../data/courses.js'
import { useLanguage } from '../i18n/locale.js'
import './CoursesNavigation.css'

export default function CoursesNavigation({ catalogHref, onCatalogSelect }) {
  const { t } = useLanguage()
  const [isOpen, setIsOpen] = useState(false)
  const [activeStack, setActiveStack] = useState(null)
  const navigationRef = useRef(null)
  const triggerRef = useRef(null)
  const mouseInside = useRef(false)

  function closeMenu() {
    setIsOpen(false)
    setActiveStack(null)
  }

  useEffect(() => {
    if (!isOpen) return
    const navigation = navigationRef.current
    const trigger = triggerRef.current

    function handleEscape(event) {
      if (event.key !== 'Escape') return
      if (navigation.contains(document.activeElement)) {
        event.stopPropagation()
        trigger.focus()
      }
      closeMenu()
    }

    function closeOnOutsidePointer(event) {
      if (!navigation.contains(event.target)) closeMenu()
    }

    document.addEventListener('keydown', handleEscape, true)
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => {
      document.removeEventListener('keydown', handleEscape, true)
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
    }
  }, [isOpen])

  function openOnHover(event) {
    if (event.pointerType !== 'mouse') return
    mouseInside.current = true
    setIsOpen(true)
  }

  function closeOnHoverExit(event) {
    if (event.pointerType !== 'mouse') return
    mouseInside.current = false
    if (!event.currentTarget.contains(document.activeElement)) closeMenu()
  }

  function closeOnFocusExit(event) {
    if (!mouseInside.current && !event.currentTarget.contains(event.relatedTarget)) closeMenu()
  }

  function toggleMenu() {
    if (isOpen) closeMenu()
    else setIsOpen(true)
  }

  return (
    <div
      className="courses-navigation"
      ref={navigationRef}
      onPointerEnter={openOnHover}
      onPointerLeave={closeOnHoverExit}
      onBlur={closeOnFocusExit}
    >
      <button
        type="button"
        className="courses-trigger"
        ref={triggerRef}
        aria-expanded={isOpen}
        aria-controls="courses-submenu"
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setIsOpen(true)
        }}
        onClick={toggleMenu}
      >
        {t('Courses')} <span aria-hidden="true" />
      </button>
      <div id="courses-submenu" className="courses-submenu" hidden={!isOpen}>
        <div className="course-stack-grid" role="group" aria-label={t('Course stacks')}>
          {courseStacks.map(({ id, name, technologies }, index) => (
            <Fragment key={id}>
              <button
                type="button"
                className="course-stack-trigger"
                style={{ '--stack-row': index + 1 }}
                aria-expanded={activeStack === id}
                aria-controls={`course-stack-${id}`}
                onPointerEnter={(event) => {
                  if (event.pointerType === 'mouse') setActiveStack(id)
                }}
                onClick={() => setActiveStack((selected) => selected === id ? null : id)}
              >
                <span lang="en">{name}</span><span aria-hidden="true">→</span>
              </button>
              <div
                id={`course-stack-${id}`}
                className="course-stack-detail"
                role="region"
                aria-label={t('{stack} technologies', { stack: name })}
                hidden={activeStack !== id}
              >
                {technologies ? (
                  <>
                    <p className="eyebrow">{t('Technologies')}</p>
                    <ul lang="en">{technologies.map((technology) => <li key={technology}>{technology}</li>)}</ul>
                  </>
                ) : (
                  <>
                    <p className="eyebrow">{t('Placeholder')}</p>
                    <p>{t('Full Stack course technologies are pending confirmation.')}</p>
                  </>
                )}
              </div>
            </Fragment>
          ))}
          {!activeStack && <p className="course-stack-detail course-stack-prompt">{t('Choose a stack to see its technologies.')}</p>}
        </div>
        <a
          className="courses-catalog-link"
          href={catalogHref}
          onClick={() => {
            closeMenu()
            onCatalogSelect()
          }}
        >
          {t('View course catalog')} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </div>
  )
}
