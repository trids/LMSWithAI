import { registrationCourses } from './courses.js'

export const registrationLimits = { name: 120, email: 254, location: 500, remark: 500 }
export const registrationPasswordMaxLength = 128
export const registrationUserTypes = [
  { id: 'student', label: 'Student' },
  { id: 'faculty', label: 'Faculty' },
  { id: 'admin', label: 'Admin' },
]

const courseIds = new Set(registrationCourses.map(({ id }) => id))
const userTypeIds = new Set(registrationUserTypes.map(({ id }) => id))
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i

export function validateRegistration(input) {
  const values = {}
  const errors = {}
  for (const field of ['name', 'email', 'course', 'location', 'remark']) {
    const value = input?.[field]
    values[field] = typeof value === 'string' ? value.trim() : ''
  }
  values.password = typeof input?.password === 'string' ? input.password : ''
  values.requestedUserType = typeof input?.requestedUserType === 'string' ? input.requestedUserType : ''

  if (!values.name) errors.name = 'Enter your name.'
  else if (values.name.length > registrationLimits.name || values.name.includes('\0')) {
    errors.name = `Enter a name of up to ${registrationLimits.name} characters.`
  }

  const localPart = values.email.split('@')[0]
  if (!values.email) errors.email = 'Enter your email address.'
  else if (
    values.email.length > registrationLimits.email || !emailPattern.test(values.email)
    || localPart.length > 64 || /(^\.|\.\.|\.$)/.test(localPart)
  ) {
    errors.email = 'Enter an email address like name@example.com.'
  }

  if (!values.password) errors.password = 'Enter a password.'
  else if ([...values.password].length > registrationPasswordMaxLength) {
    errors.password = `Use up to ${registrationPasswordMaxLength} characters.`
  } else if (!values.password.isWellFormed() || /[\0\r\n]/.test(values.password) || !values.password.trim()) {
    errors.password = 'Use valid text with at least one non-space character and no line breaks.'
  }

  if (!userTypeIds.has(values.requestedUserType)) errors.requestedUserType = 'Choose a valid user type.'

  if (!courseIds.has(values.course)) errors.course = 'Choose an available course.'
  if ((input?.location != null && typeof input.location !== 'string')
    || values.location.length > registrationLimits.location || values.location.includes('\0')) {
    errors.location = `Enter a location of up to ${registrationLimits.location} characters.`
  }
  if ((input?.remark != null && typeof input.remark !== 'string')
    || values.remark.length > registrationLimits.remark || values.remark.includes('\0')) {
    errors.remark = `Enter a remark of up to ${registrationLimits.remark} characters.`
  }

  values.location ||= null
  values.remark ||= null
  return { values, errors }
}
