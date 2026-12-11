import axios from 'axios'

const usersUrl = 'https://jsonplaceholder.typicode.com/users'

function displayText(value) {
  return typeof value === 'string' && value.trim() ? value : '—'
}

export async function fetchSampleUsers(signal) {
  const { data } = await axios.get(usersUrl, { signal, timeout: 10_000 })

  if (!Array.isArray(data) || data.some((user) => typeof user?.id !== 'number')) {
    throw new TypeError('Unexpected sample users response')
  }

  return data.map(({ id, name, username, email, phone, company }) => ({
    id,
    name: displayText(name),
    username: displayText(username),
    email: displayText(email),
    phone: displayText(phone),
    company: displayText(company?.name),
  }))
}
