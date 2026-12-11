export const roleDashboards = {
  student: { path: '/dashboard/student', title: 'Student Dashboard' },
  faculty: { path: '/dashboard/faculty', title: 'Faculty Dashboard' },
  admin: { path: '/dashboard/admin', title: 'Admin Dashboard' },
}

export const signInError = 'Could not sign in. Check your email, password, and user type and try again.'
export const signInUrl = '/?signin=1'
export const authRequestHeaders = { 'X-LMS-Request': 'same-origin' }

export function validateSignIn(input) {
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : ''
  const password = typeof input?.password === 'string' ? input.password : ''
  const role = typeof input?.role === 'string' ? input.role : ''
  const errors = {}
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.'
  }
  if (!password || password.length > 256 || !password.isWellFormed() || /[\0\r\n]/.test(password)) {
    errors.password = 'Enter a valid password.'
  }
  if (!Object.hasOwn(roleDashboards, role)) errors.role = 'Choose a user type.'
  return { email, password, role, errors }
}
