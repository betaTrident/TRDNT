import bcrypt from 'bcryptjs'

const PIN_REGEX = /^\d{4,6}$/
const BCRYPT_COST = 10

export function assertValidManagerPin(pin: string): void {
  if (!PIN_REGEX.test(pin)) {
    throw new Error('PIN must be 4–6 digits')
  }
}

export async function hashManagerPin(pin: string): Promise<string> {
  assertValidManagerPin(pin)
  return bcrypt.hash(pin, BCRYPT_COST)
}

export async function verifyManagerPin(
  pin: string,
  hash: string
): Promise<boolean> {
  if (!PIN_REGEX.test(pin)) {
    return false
  }

  return bcrypt.compare(pin, hash)
}
