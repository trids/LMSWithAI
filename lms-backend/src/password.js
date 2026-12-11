import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const deriveKey = promisify(scrypt)
const options = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 ** 2 }
const saltLength = 16
const keyLength = 32
const format = ['scrypt', options.N, options.r, options.p].join('$')
export const dummyPasswordHash = [format, '0'.repeat(saltLength * 2), '0'.repeat(keyLength * 2)].join('$')

export async function hashPassword(password) {
  const salt = randomBytes(saltLength)
  const key = await deriveKey(password, salt, keyLength, options)
  return [format, salt.toString('hex'), key.toString('hex')].join('$')
}

export async function matchesPassword(password, hash) {
  if (typeof hash !== 'string' || !hash.startsWith(format + '$')) return false
  const parts = hash.slice(format.length + 1)
  if (!/^[0-9a-f]{32}\$[0-9a-f]{64}$/.test(parts)) return false

  const [salt, key] = parts.split('$').map((part) => Buffer.from(part, 'hex'))
  const candidate = await deriveKey(password, salt, keyLength, options)
  return timingSafeEqual(candidate, key)
}
