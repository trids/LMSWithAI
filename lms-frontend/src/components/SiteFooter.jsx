import { Wordmark } from './Hero.jsx'
import { useLanguage } from '../i18n/locale.js'

export default function SiteFooter({ page = 'home' }) {
  const { t } = useLanguage()
  const home = page === 'home' ? '' : '/'

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <a className="brand" href={`${home}#home`} aria-label={t('LMS home')}>LMS<span>.</span></a>
        <nav className="footer-navigation" aria-label={t('Footer navigation')}>
          <a href="/dashboard" className="text-link" aria-current={page === 'dashboard' ? 'page' : undefined}>{t('Dashboard')}</a>
          <a href={`${home}#contact`} className="text-link">{t('Contact Us')} <span aria-hidden="true">↗</span></a>
        </nav>
      </div>
      <Wordmark closing />
    </footer>
  )
}
