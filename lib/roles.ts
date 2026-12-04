export type UserRole = 'admin' | 'cashier' | 'kitchen'

/** Role → default landing page */
export const ROLE_LANDING: Record<UserRole, string> = {
  admin:   '/dashboard',
  cashier: '/pos',
  kitchen: '/kitchen',
}
