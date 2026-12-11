import { useEffect, useLayoutEffect, useState } from 'react'
import DemoForm from './components/DemoForm.jsx'
import ExternalData from './components/ExternalData.jsx'
import Hero from './components/Hero.jsx'
import LearningDemo from './components/LearningDemo.jsx'
import RegistrationForm from './components/RegistrationForm.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import SiteHeader from './components/SiteHeader.jsx'
import { courses, formatPrice } from './data/courses.js'
import { contactFields } from './data/formFields.js'
import Emphasis from './i18n/Emphasis.jsx'
import { useLanguage } from './i18n/locale.js'
import './App.css'

const approach = [
  ['Understand', 'Start with the concept', 'Read an explanation and see how the idea applies to a web project.'],
  ['Practice', 'Try it for yourself', 'Use a focused exercise to test what you’ve learned.'],
  ['Make', 'Put the pieces together', 'Apply the concept to something you can build and revisit.'],
]

function LearningApproach() {
  const { t } = useLanguage()
  return (
    <section id="approach" className="section approach-section" tabIndex={-1} aria-labelledby="approach-title" data-reveal>
      <div className="container section-grid">
        <div className="section-intro">
          <p className="eyebrow">{t('The learning approach')}</p>
          <h2 id="approach-title"><Emphasis text="Learn by |making.|" /></h2>
          <p>{t('Work through a concept, try it in an exercise, then use it in a project of your own.')}</p>
        </div>
        <ul className="ruled-list approach-list">
          {approach.map(([label, title, description]) => (
            <li key={label}>
              <span className="eyebrow">{t(label)}</span>
              <div>
                <h3>{t(title)}</h3>
                <p>{t(description)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Courses({ onCourseSelect }) {
  const { t } = useLanguage()
  return (
    <section id="courses" className="section courses-section" tabIndex={-1} aria-labelledby="courses-title" data-reveal>
      <div className="container section-grid">
        <div className="section-intro">
          <p className="eyebrow">{t('Example course catalog')}</p>
          <h2 id="courses-title"><Emphasis text="Find your |next course.|" /></h2>
          <p>{t('Explore example courses in web development. The course names and prices are for illustration only.')}</p>
          <a href="#registration" className="button">{t('Go to registration')} <span aria-hidden="true">→</span></a>
        </div>
        <ul className="ruled-list course-list">
          {courses.map((course) => (
            <li key={course.id}>
              <div>
                <p className="eyebrow">{t(course.topic)}</p>
                <h3 lang="en">{course.name}</h3>
                <p>{t(course.description)}</p>
              </div>
              <div className="course-actions">
                <p className="course-price"><span>{t('Example price')}</span>{formatPrice(course)}</p>
                <a
                  className="text-link"
                  href="#registration"
                  aria-label={t('Select {course} for registration', { course: course.name })}
                  onClick={() => onCourseSelect(course.id)}
                >
                  {t('Select')} <span aria-hidden="true">↗</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function App() {
  const { t } = useLanguage()
  const [selectedCourse, setSelectedCourse] = useState('')

  useLayoutEffect(() => {
    const hash = window.location.hash
    const target = document.getElementById(hash.slice(1))
    if (!target) return

    let mounted = true
    target.scrollIntoView({ behavior: 'instant' })
    document.fonts.ready.then(() => {
      if (mounted && window.location.hash === hash) target.scrollIntoView({ behavior: 'instant' })
    })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.dataset.revealed = 'true'
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.08 })
    document.querySelectorAll('[data-reveal]').forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <a className="skip-link" href="#main-content">{t('Skip to content')}</a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <Hero onCourseSelect={setSelectedCourse} />
        <LearningApproach />
        <LearningDemo />
        <Courses onCourseSelect={setSelectedCourse} />
        <section id="registration" className="section registration-section" tabIndex={-1} aria-labelledby="registration-title" data-reveal>
          <div className="container section-grid">
            <div className="section-intro">
              <p className="eyebrow">{t('Registration')}</p>
              <h2 id="registration-title"><Emphasis text="Start |learning.|" /></h2>
              <p>{t('Choose a course and send your registration request.')}</p>
            </div>
            <RegistrationForm selectedCourse={selectedCourse} onCourseChange={setSelectedCourse} />
          </div>
        </section>
        <ExternalData />
        <section id="contact" className="contact-section" tabIndex={-1} aria-labelledby="contact-title">
          <div className="section" data-reveal>
            <div className="container section-grid">
              <div className="section-intro">
                <p className="eyebrow">{t('Contact Us')}</p>
                <h2 id="contact-title"><Emphasis text="Ask a |question.|" /></h2>
                <p>{t('Try the contact form with a question about a course or about getting started.')}</p>
              </div>
              <DemoForm
                id="contact"
                fields={contactFields}
                notice="Demo form. Submitting it does not send a message."
                action="Try contact form"
                success="Demo contact form validated. No message was sent."
              />
            </div>
          </div>
          <div className="closing">
            <div className="container closing-inner">
              <h2><Emphasis text="What will you |build next?|" /></h2>
              <div className="actions">
                <a href="#courses" className="button button-ink">{t('Explore courses')} <span aria-hidden="true">↗</span></a>
                <a href="#home" className="button">{t('Back to top')} <span aria-hidden="true">↑</span></a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
