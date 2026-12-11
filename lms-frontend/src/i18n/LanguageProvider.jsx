import { useLayoutEffect, useState } from 'react'
import { LanguageContext, languages, languageStorageKey, translate } from './locale.js'

function initialLanguage() {
  try {
    const saved = localStorage.getItem(languageStorageKey)
    if (languages.some(([code]) => code === saved)) return saved
  } catch {
    // The selection still works for this visit when storage is unavailable.
  }
  return 'en'
}

export default function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(initialLanguage)
  const t = (source, values) => translate(language, source, values)

  useLayoutEffect(() => {
    document.documentElement.lang = language
    document.title = translate(language, 'Welcome to |LMS!|').replaceAll('|', '')
  }, [language])

  function selectLanguage(code) {
    if (!languages.some(([id]) => id === code)) return
    setLanguage(code)
    try {
      localStorage.setItem(languageStorageKey, code)
    } catch {
      // Restricted browser storage does not prevent a language change.
    }
  }

  return <LanguageContext.Provider value={{ language, selectLanguage, t }}>{children}</LanguageContext.Provider>
}
