import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { learningPaths } from '../data/learningPaths.js'
import Emphasis from '../i18n/Emphasis.jsx'
import { useLanguage } from '../i18n/locale.js'

export default function LearningDemo() {
  const { t } = useLanguage()
  const [selected, setSelected] = useState(learningPaths[0])
  const [hasEntered, setHasEntered] = useState(false)
  const panelRef = useRef(null)
  const pathRef = useRef(null)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setHasEntered(true)
      observer.disconnect()
    }, { threshold: 0.25 })
    observer.observe(panelRef.current)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const path = pathRef.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0

    function drawPath() {
      window.cancelAnimationFrame(frame)
      path.style.transition = 'none'
      if (motion.matches || !hasEntered) {
        path.style.strokeDasharray = ''
        path.style.strokeDashoffset = ''
        return
      }

      const length = path.getTotalLength()
      path.style.strokeDasharray = `${length} ${length}`
      path.style.strokeDashoffset = length
      path.getBoundingClientRect()
      frame = window.requestAnimationFrame(() => {
        path.style.transition = 'stroke-dashoffset 2s cubic-bezier(0.33, 0, 0.27, 1)'
        path.style.strokeDashoffset = '0'
      })
    }

    drawPath()
    motion.addEventListener('change', drawPath)
    return () => {
      window.cancelAnimationFrame(frame)
      motion.removeEventListener('change', drawPath)
    }
  }, [selected, hasEntered])

  return (
    <section className="section demo-section" aria-labelledby="demo-title" data-reveal>
      <div className="container section-grid">
        <div className="section-intro">
          <p className="eyebrow">{t('Interactive demonstration')}</p>
          <h2 id="demo-title"><Emphasis text="Follow a |learning path.|" /></h2>
          <p>{t('Choose a path to see how a lesson can lead from a first concept to a finished project.')}</p>
          <div className="variant-picker" role="group" aria-label={t('Choose an illustrative learning path')}>
            {learningPaths.map((variant) => (
              <button
                key={variant.id}
                type="button"
                className="variant"
                aria-pressed={selected.id === variant.id}
                onClick={() => setSelected(variant)}
              >
                {t(variant.name)}
              </button>
            ))}
          </div>
        </div>
        <figure className="demo-panel" ref={panelRef} data-entered={hasEntered}>
          <figcaption className="eyebrow">{t('Illustrative learning path')}</figcaption>
          <svg viewBox="0 0 612 216" aria-hidden="true" focusable="false">
            <path className="diagram-grid" d="M 48 32 H 564 M 48 80 H 564 M 48 128 H 564 M 48 176 H 564 M 48 32 V 176 M 134 32 V 176 M 220 32 V 176 M 306 32 V 176 M 392 32 V 176 M 478 32 V 176 M 564 32 V 176" />
            <path className="diagram-guide" d={selected.path} />
            <path className="diagram-path" ref={pathRef} d={selected.path} />
            <circle className="diagram-origin" cx="48" cy="160" r="4.5" />
          </svg>
          <dl className="demo-facts" aria-live="polite" aria-atomic="true">
            {selected.facts.map(([label, fact]) => (
              <div key={label}>
                <dt className="eyebrow">{t(label)}</dt>
                <dd>{t(fact)}</dd>
              </div>
            ))}
          </dl>
        </figure>
      </div>
    </section>
  )
}
