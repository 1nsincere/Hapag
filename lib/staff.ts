'use client'

/**
 * Staff accounts (Admin → Staff).
 *  • Login + password live in Firebase Authentication (Firebase stores/checks passwords).
 *  • Name, role and active flag live in Firestore staff/{uid}.
 */
import { sendPasswordResetEmail } from 'firebase/auth'
import { collection, doc, onSnapshot, updateDoc } from 'firebase/firestore'
import { db, auth } from './firebase'
import type { UserRole } from './roles'
import { guardDemo } from './demo'

export interface StaffMember {
  uid: string
  name: string
  email: string
  role: UserRole
  active: boolean
  createdAt: number
  updatedAt?: number
}

export const ROLE_INFO: Record<UserRole, { label: string; can: string; icon: string }> = {
  admin:   { label: 'Admin',   can: 'Everything: menu, tables, floor plan, staff, settings, cashier and kitchen', icon: 'admin_panel_settings' },
  cashier: { label: 'Cashier', can: 'Cashier screen: accept orders, take payments, walk-ins, tables', icon: 'point_of_sale' },
  kitchen: { label: 'Kitchen', can: 'Kitchen screen: see paid tickets, mark cooking / ready / served', icon: 'skillet' },
}

/** Admin only — every staff profile, newest first */
export function listenToStaff(callback: (staff: StaffMember[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    collection(db, 'staff'),
    snap => callback(snap.docs.map(d => ({ uid: d.id, ...d.data() } as StaffMember)).sort((a, b) => b.createdAt - a.createdAt)),
    err => { console.error('[listenToStaff]', err); onError?.(err) },
  )
}

const FRIENDLY: Record<string, string> = {
  'auth/email-already-in-use': 'That email already has a login. If they used to work here, find them in the list and reactivate them.',
  'auth/invalid-email': 'That email address doesn’t look right.',
  'auth/weak-password': 'The password must be at least 6 characters.',
  'auth/network-request-failed': 'Can’t reach the server — check the internet connection.',
}

export async function createStaffAccount(input: { name: string; email: string; password: string; role: UserRole }) {
  guardDemo('Adding staff')
  const user = auth.currentUser
  if (!user || user.isAnonymous) throw new Error('Sign in again to add staff.')

  const response = await fetch('/api/staff', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(input),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not create the staff account. Try again.')
  return result.uid as string
}

export async function updateStaff(uid: string, patch: Partial<Pick<StaffMember, 'name' | 'role' | 'active'>>) {
  guardDemo('Changing staff accounts')
  await updateDoc(doc(db, 'staff', uid), { ...patch, updatedAt: Date.now() })
}

/** Firebase emails the person a secure link to choose a new password */
export async function sendStaffPasswordReset(email: string) {
  guardDemo('Password resets')
  try {
    await sendPasswordResetEmail(auth, email)
  } catch (err) {
    const code = (err as { code?: string }).code ?? ''
    throw new Error(FRIENDLY[code] ?? (err as Error).message)
  }
}
