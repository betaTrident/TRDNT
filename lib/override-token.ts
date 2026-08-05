import { createHmac, timingSafeEqual } from 'crypto'

const TOKEN_TTL_MS = 5 * 60 * 1000

function getOverrideSecret(): string {
  const secret = process.env.OVERRIDE_SECRET
  if (!secret) {
    throw new Error(
      'OVERRIDE_SECRET is not configured. Set it in the server environment before signing override tokens.'
    )
  }
  return secret
}

function signaturesMatch(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'hex')
  const actualBuf = Buffer.from(actual, 'hex')

  if (expectedBuf.length !== actualBuf.length) {
    return false
  }

  return timingSafeEqual(expectedBuf, actualBuf)
}

export function signOverrideToken(payload: {
  cart_hash: string
  manager_id: string
}): string {
  const secret = getOverrideSecret()
  const data = JSON.stringify({ ...payload, iat: Date.now() })
  const sig = createHmac('sha256', secret).update(data).digest('hex')
  return Buffer.from(JSON.stringify({ data, sig })).toString('base64url')
}

export function verifyOverrideToken(token: string, cart_hash: string): boolean {
  try {
    const secret = process.env.OVERRIDE_SECRET
    if (!secret) {
      return false
    }

    const { data, sig } = JSON.parse(
      Buffer.from(token, 'base64url').toString()
    ) as { data: string; sig: string }

    const expected = createHmac('sha256', secret).update(data).digest('hex')
    if (!signaturesMatch(expected, sig)) {
      return false
    }

    const payload = JSON.parse(data) as {
      cart_hash: string
      manager_id: string
      iat: number
    }

    if (payload.cart_hash !== cart_hash) {
      return false
    }

    if (Date.now() - payload.iat > TOKEN_TTL_MS) {
      return false
    }

    return true
  } catch {
    return false
  }
}
