import { useLanguage } from './locale.js'

export default function Emphasis({ text }) {
  const { t } = useLanguage()
  const [before, emphasis, after] = t(text).split('|')
  return <>{before}{emphasis && <em>{emphasis}</em>}{after}</>
}
