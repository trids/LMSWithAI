import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './BootstrapControls.scss'
import App from './App.jsx'
import ChatBot from './components/ChatBot.jsx'
import Dashboard from './pages/Dashboard.jsx'
import RoleDashboard from './pages/RoleDashboard.jsx'
import TrendingTopics from './pages/TrendingTopics.jsx'
import { roleDashboards } from './data/auth.js'
import LanguageProvider from './i18n/LanguageProvider.jsx'

const path = window.location.pathname.replace(/\/$/, '')
const pages = new Map([
  ['/trending-topics', { Component: TrendingTopics, title: 'Trending Topics | LMS' }],
  ['/dashboard', { Component: Dashboard, title: 'Registration Dashboard | LMS' }],
  ...Object.entries(roleDashboards).map(([role, { path, title }]) => [
    path, { Component: RoleDashboard, title: title + ' | LMS', role },
  ]),
])
const { Component, title, role } = pages.get(path) ?? { Component: App }
if (title) document.title = title
const page = <><Component role={role} /><ChatBot /></>

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {Component === App ? <LanguageProvider>{page}</LanguageProvider> : page}
  </StrictMode>,
)
