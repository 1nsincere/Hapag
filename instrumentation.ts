import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { getAuthSecret } from './lib/server/authSecret'

export function register() {
  if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) getAuthSecret()
}
