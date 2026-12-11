export const courses = [
  {
    id: 'intro-to-web',
    name: 'Introduction to Web Development',
    topic: 'HTML and CSS',
    description: 'Build an accessible web page with semantic HTML and responsive CSS.',
    priceMinor: 99900,
    currency: 'INR',
  },
  {
    id: 'react-fundamentals',
    name: 'React Fundamentals',
    topic: 'Frontend',
    description: 'Use components, state, and events to build an interactive interface.',
    priceMinor: 149900,
    currency: 'INR',
  },
  {
    id: 'node-express',
    name: 'Node.js and Express Essentials',
    topic: 'Backend',
    description: 'Create an API with Express routes, middleware, and input validation.',
    priceMinor: 179900,
    currency: 'INR',
  },
  {
    id: 'full-stack',
    name: 'Full-Stack Application Development',
    topic: 'Full stack',
    description: 'Connect a React interface to an API in a complete web project.',
    priceMinor: 299900,
    currency: 'INR',
  },
]

export const courseStacks = [
  { id: 'mean', name: 'MEAN Stack', technologies: ['MongoDB', 'Express.js', 'Angular', 'Node.js'] },
  { id: 'mern', name: 'MERN Stack', technologies: ['MongoDB', 'Express.js', 'React', 'Node.js'] },
  { id: 'full', name: 'Full Stack', courseId: 'full-stack' },
]

export const registrationCourses = [
  ...courses,
  ...courseStacks.filter(({ courseId }) => !courseId),
]

export function formatPrice({ priceMinor, currency }) {
  const options = { style: 'currency', currency, currencyDisplay: 'code' }
  const formatter = new Intl.NumberFormat('en-IN', options)
  const fractionDigits = formatter.resolvedOptions().maximumFractionDigits
  const amount = priceMinor / 10 ** fractionDigits
  return new Intl.NumberFormat('en-IN', {
    ...options,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : fractionDigits,
  }).format(amount)
}
