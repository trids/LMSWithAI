import { useRef, useState } from 'react'
import { courses, formatPrice } from '../data/courses.js'
import { useLanguage } from '../i18n/locale.js'
import './CourseSlider.css'

export default function CourseSlider({ onCourseSelect }) {
  const { t } = useLanguage()
  const [current, setCurrent] = useState(0)
  const swipeStart = useRef(null)
  const count = courses.length

  if (count === 0) return null

  function move(direction) {
    setCurrent((index) => (index + direction + count) % count)
  }

  function handleArrowKey(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    move(event.key === 'ArrowLeft' ? -1 : 1)
  }

  function startSwipe(event) {
    if (event.pointerType !== 'touch' || !event.isPrimary || event.target.closest('a')) return
    swipeStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function finishSwipe(event) {
    const start = swipeStart.current
    if (start?.id !== event.pointerId) return
    swipeStart.current = null
    const horizontal = event.clientX - start.x
    const vertical = event.clientY - start.y
    if (Math.abs(horizontal) >= 42 && Math.abs(horizontal) > Math.abs(vertical)) {
      move(horizontal > 0 ? -1 : 1)
    }
  }

  return (
    <section className="course-slider" aria-labelledby="course-slider-title" aria-roledescription={t('carousel')}>
      <div className="course-slider-header">
        <h2 className="eyebrow" id="course-slider-title">{t('Example courses')}</h2>
        {count > 1 && (
          <div className="course-slider-controls" role="group" aria-label={t('Slide controls')} onKeyDown={handleArrowKey}>
            <button type="button" aria-label={t('Previous course')} onClick={() => move(-1)}>←</button>
            <span className="course-slider-position" aria-hidden="true">{current + 1} / {count}</span>
            <button type="button" aria-label={t('Next course')} onClick={() => move(1)}>→</button>
          </div>
        )}
      </div>
      <p className="course-slider-announcement" role="status">
        {t('Course {current} of {count}. {course}.', { current: current + 1, count, course: courses[current].name })}
      </p>
      <div
        className="course-slider-slides"
        onPointerDown={startSwipe}
        onPointerUp={finishSwipe}
        onPointerCancel={() => { swipeStart.current = null }}
      >
        {courses.map((course, index) => (
          <div
            key={course.id}
            className="course-slider-slide"
            role="group"
            aria-roledescription={t('slide')}
            aria-label={t('{current} of {count}', { current: index + 1, count })}
            inert={index !== current}
          >
            <h3 lang="en">{course.name}</h3>
            <p className="course-slider-description">{t(course.description)}</p>
            <div className="course-slider-footer">
              <p className="course-slider-price">
                <span className="eyebrow">{t('Example price')}</span>
                <strong>{formatPrice(course)}</strong>
              </p>
              <a
                className="button"
                href="#registration"
                aria-label={t('Register for {course}', { course: course.name })}
                onClick={() => onCourseSelect(course.id)}
              >
                {t('Register')} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
