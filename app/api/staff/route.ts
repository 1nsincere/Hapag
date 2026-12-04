import { NextResponse } from 'next/server'
import { adminAuth, adminDb } from '@/lib/server/firebaseAdmin'

export const runtime = 'nodejs'

const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return fail('Sign in again to add staff.', 401)

  try {
    const auth = adminAuth()
    const caller = await auth.verifyIdToken(token, true).catch(() => null)
    if (!caller || caller.firebase.sign_in_provider === 'anonymous') {
      return fail('Sign in again to add staff.', 401)
    }

    const db = adminDb()
    const callerRef = db.collection('staff').doc(caller.uid)
    const isOwner = (profile: FirebaseFirestore.DocumentSnapshot) =>
      profile.get('active') === true && profile.get('role') === 'admin' && profile.get('demo') !== true
    if (!isOwner(await callerRef.get())) return fail('Only an active owner admin can add staff.', 403)

    const body = await req.json().catch(() => null)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    const role: unknown = body?.role
    if (!name || name.length > 128 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        password.length < 6 || password.length > 4096 ||
        (role !== 'admin' && role !== 'cashier' && role !== 'kitchen')) {
      return fail('Enter a name, valid email, password of at least 6 characters, and a staff role.', 400)
    }

    const user = await auth.createUser({ email, password, displayName: name })
    const now = Date.now()
    let provisioned: boolean
    try {
      provisioned = await db.runTransaction(async tx => {
        if (!isOwner(await tx.get(callerRef))) return false
        tx.create(db.collection('staff').doc(user.uid), { name, email, role, active: true, createdAt: now, updatedAt: now })
        return true
      })
    } catch (error) {
      await auth.deleteUser(user.uid).catch(cleanup => console.error('[staff] Could not roll back Auth user', cleanup))
      throw error
    }
    if (!provisioned) {
      await auth.deleteUser(user.uid)
      return fail('Your admin access changed. Staff account creation was cancelled.', 403)
    }

    return NextResponse.json({ uid: user.uid }, { status: 201 })
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === 'auth/email-already-exists') {
      return fail('That email already has a login. If they used to work here, find them in the staff list.', 409)
    }
    if (code === 'auth/invalid-password' || code === 'auth/invalid-email') {
      return fail('Check the email and password and try again.', 400)
    }
    console.error('[staff] Account creation failed', code)
    return fail('Could not create the staff account. Try again or contact the owner.', 500)
  }
}
