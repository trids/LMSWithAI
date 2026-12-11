import { useEffect, useRef } from 'react'
import notebook from '../assets/study-notebook.webp'
import CourseSlider from './CourseSlider.jsx'
import Emphasis from '../i18n/Emphasis.jsx'
import { useLanguage } from '../i18n/locale.js'

const desktopFrames = [
  [0, 0, 0, -3, 1, 1],
  [0.36, 0.035, -0.05, 7, 0.91, 1],
  [0.75, 0.095, -0.21, 17, 0.68, 0.65],
  [1.05, 0.18, -0.37, 27, 0.52, 0],
]
const mobileFrames = [
  [0, 0, 0, -3, 1, 1],
  [0.3, 0.035, -0.15, 5, 0.89, 1],
  [0.66, 0.11, -0.46, 14, 0.71, 0.44],
  [0.96, 0.23, -0.55, 24, 0.54, 0],
]

function sampleFrames(frames, position) {
  const nextIndex = frames.findIndex(([key]) => key > position)
  if (nextIndex === -1) return frames.at(-1).slice(1)
  if (nextIndex === 0) return frames[0].slice(1)

  const [start, ...from] = frames[nextIndex - 1]
  const [end, ...to] = frames[nextIndex]
  const progress = (position - start) / (end - start)
  const eased = progress * progress * (3 - 2 * progress)
  return from.map((value, index) => value + (to[index] - value) * eased)
}

export function Wordmark({ elementRef, closing = false }) {
  return (
    <div className={`wordmark${closing ? ' wordmark-closing' : ''}`} aria-hidden="true">
      <div className="wordmark-letters container" ref={elementRef}>
        <span>L</span><span>M</span><span>S<span className="wordmark-period">.</span></span>
      </div>
    </div>
  )
}

export default function Hero({ onCourseSelect }) {
  const { t } = useLanguage()
  const stageRef = useRef(null)
  const objectRef = useRef(null)
  const wordmarkRef = useRef(null)

  useEffect(() => {
    const cue = stageRef.current
    const object = objectRef.current
    const wordmark = wordmarkRef.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mobile = window.matchMedia('(max-width: 760px)')
    let frame = 0
    let anchorX = 0
    let anchorY = 0

    function draw() {
      frame = 0
      if (motion.matches) {
        object.style.visibility = 'hidden'
        wordmark.style.removeProperty('--spread')
        wordmark.style.removeProperty('--drop')
        return
      }

      const scroll = Math.max(window.scrollY, 0)
      const [x, y, rotation, scale, opacity] = sampleFrames(
        mobile.matches ? mobileFrames : desktopFrames,
        scroll / window.innerHeight,
      )
      object.style.left = `${anchorX + x * window.innerWidth}px`
      object.style.top = `${anchorY + y * window.innerHeight}px`
      object.style.transform = `translate(-50%, -50%) rotate(${rotation}deg) scale(${scale})`
      object.style.opacity = opacity
      object.style.visibility = opacity > 0 ? 'visible' : 'hidden'

      const departure = Math.min(scroll / 700, 1)
      wordmark.style.setProperty('--spread', `${departure * 6}vw`)
      wordmark.style.setProperty('--drop', `${departure * 132}px`)
    }

    function measure() {
      const rect = cue.getBoundingClientRect()
      anchorX = rect.left + rect.width / 2
      anchorY = rect.top + window.scrollY + rect.height / 2
      schedule()
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(draw)
    }

    measure()
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(cue)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', schedule, { passive: true })
    motion.addEventListener('change', measure)
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', schedule)
      motion.removeEventListener('change', measure)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <section id="home" className="hero" tabIndex={-1} aria-labelledby="home-title">
      <div className="container hero-main">
        <div className="hero-copy">
          <p className="eyebrow">{t('The online learning space')}</p>
          <h1 id="home-title"><Emphasis text="Welcome to |LMS!|" /></h1>
          <p className="hero-lede">
            {t('Build web development skills with short lessons and hands-on projects you can finish at your own pace.')}
          </p>
          <div className="actions">
            <a href="#courses" className="button button-ink">
              {t('Explore courses')} <span aria-hidden="true">↗</span>
            </a>
            <a href="#registration" className="button">
              {t('Register')} <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
        <div className="hero-feature">
          <CourseSlider onCourseSelect={onCourseSelect} />
          <div className="hero-stage" ref={stageRef} aria-hidden="true">
            <div className="stage-frame">
              <span className="stage-cross">+</span>
              <span className="stage-cross">+</span>
              <span className="stage-cross">+</span>
              <span className="stage-cross">+</span>
            </div>
          </div>
        </div>
      </div>
      <img className="travelling-notebook" ref={objectRef} src={notebook} alt="" aria-hidden="true" />
      <div className="container hero-strip">
        <span>{t('Self-paced web development')}</span>
        <a href="#approach">{t('The learning approach')} <span aria-hidden="true">↓</span></a>
      </div>
      <Wordmark elementRef={wordmarkRef} />
    </section>
  )
}
