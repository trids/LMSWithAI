import { createContext, useContext } from 'react'
import home from './homeMessages.js'
import forms from './formMessages.js'

export const languages = [
  ['en', 'English'],
  ['bn', 'বাংলা'],
  ['hi', 'हिन्दी'],
  ['kn', 'ಕನ್ನಡ'],
  ['ta', 'தமிழ்'],
]
export const languageStorageKey = 'lms.language'
export const messages = [...home, ...forms]

const translations = new Map(languages.slice(1).map(([code], index) => [
  code, new Map(messages.map((row) => [row[0], row[index + 1]])),
]))

export function translate(language, source, values = {}) {
  const message = translations.get(language)?.get(source)?.trim() || source
  return message.replace(/\{(\w+)\}/gu, (token, name) => Object.hasOwn(values, name) ? String(values[name]) : token)
}

export const LanguageContext = createContext({
  language: 'en',
  t: (source, values) => translate('en', source, values),
})

export function useLanguage() {
  return useContext(LanguageContext)
}
