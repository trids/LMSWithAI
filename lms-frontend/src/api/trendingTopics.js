import axios from 'axios'
import { developerTopics } from '../data/developerTopics.js'

const articlesUrl = 'https://dev.to/api/articles'
export const articleSampleSize = 60

export async function fetchTrendingTopics(days, signal) {
  const { data } = await axios.get(articlesUrl, {
    params: { top: days, per_page: articleSampleSize },
    timeout: 10_000,
    signal,
  })
  if (!Array.isArray(data)) throw new TypeError('Unexpected DEV Community articles response')

  const counts = new Map()
  for (const article of data) {
    if (!Array.isArray(article?.tag_list)) continue
    for (const tag of new Set(article.tag_list)) {
      if (typeof tag !== 'string' || !Object.hasOwn(developerTopics, tag)) continue
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }

  return [...counts].map(([tag, count]) => {
    const [name, description] = developerTopics[tag]
    return { tag, count, name, description, url: `https://dev.to/t/${tag}` }
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 8)
}
