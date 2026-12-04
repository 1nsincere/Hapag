const devState = globalThis as typeof globalThis & { hapagDevSecret?: string }

export function getAuthSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET?.trim()
  if (process.env.NODE_ENV === 'production') {
    if (!secret || secret.length < 32 || new Set(secret).size < 8 ||
        /dev-secret-change-me|hapag-practice-webhook-secret|change.?me|replace.?me|placeholder/i.test(secret)) {
      throw new Error('Set NEXTAUTH_SECRET to a randomly generated secret of at least 32 characters.')
    }
    return secret
  }

  return secret || (devState.hapagDevSecret ??= Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join(''))
}
