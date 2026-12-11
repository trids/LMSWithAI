import { registrationCourses } from '../../lms-frontend/src/data/courses.js'

const courseNames = new Map(registrationCourses.map(({ id, name }) => [id, name]))

export const registrationReportQuery = `
  WITH categories AS (
    SELECT
      course,
      CASE
        WHEN location IS NULL OR location ~ '^[[:space:]]*$' THEN 'Not specified'
        WHEN location ~* '[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+'
          OR lower(btrim(location)) = lower(btrim(name)) THEN 'Withheld location'
        ELSE location
      END COLLATE "C" AS location
    FROM public.registrations
  )
  SELECT
    CASE WHEN GROUPING(course) = 0 THEN 'course'
         WHEN GROUPING(location) = 0 THEN 'location'
         ELSE 'total' END AS dimension,
    CASE WHEN GROUPING(course) = 0 THEN course ELSE location END AS category,
    count(*) AS registrations
  FROM categories
  GROUP BY GROUPING SETS ((), (course), (location))
`

function rankedCategories(counts) {
  return Array.from(counts, ([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'en'))
}

export function registrationReportStore(pool) {
  return async function getRegistrationReport() {
    const { rows } = await pool.query(registrationReportQuery)
    let total = 0
    const courseCounts = new Map()
    const locationCounts = new Map()

    for (const { dimension, category, registrations } of rows) {
      const count = Number(registrations)
      if (dimension === 'total') {
        total = count
      } else if (dimension === 'course') {
        const label = courseNames.get(category) ?? 'Unlisted course'
        courseCounts.set(label, (courseCounts.get(label) ?? 0) + count)
      } else if (dimension === 'location') {
        locationCounts.set(category, count)
      }
    }

    return { total, byCourse: rankedCategories(courseCounts), byLocation: rankedCategories(locationCounts) }
  }
}
