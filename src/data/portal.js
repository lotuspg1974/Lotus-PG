// Resident app accounts: verification by the admin, and a private statement for each verified resident.
import { deleteDoc, doc, runTransaction, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { today, thisMonth } from '../utils/storage'
import { cleanPhone, phoneError } from '../utils/validate'
import { accounts } from '../utils/accounts'

const ref = (name, id) => doc(db, name, id)

// Links an app account to a resident record and copies only the details the record is missing.
export function verifyProfile(uid, tenantId) {
  return runTransaction(db, async (tx) => {
    const profile = (await tx.get(ref('tenantProfiles', uid))).data()
    const tenant = (await tx.get(ref('tenants', tenantId))).data()
    const file = (await tx.get(ref('profileFiles', uid))).data()
    if (!profile || !tenant) throw new Error('The profile or resident record no longer exists.')
    const next = { ...tenant }
    if (!next.emergency && profile.emergency && !phoneError(profile.emergency) && cleanPhone(profile.emergency) !== next.mobile) next.emergency = cleanPhone(profile.emergency)
    for (const key of ['email', 'org', 'photo']) if (!next[key] && profile[key]) next[key] = profile[key]
    if (!next.idNumber && profile.idNumber) Object.assign(next, { idType: profile.idType, idNumber: profile.idNumber })
    if (!next.hasAadhaar && file?.data) {
      tx.set(ref('tenantFiles', `${tenantId}_aadhaar`), { tenantId, name: file.name, data: file.data })
      next.hasAadhaar = true
    }
    tx.set(ref('tenants', tenantId), next)
    tx.set(ref('tenantProfiles', uid), { ...profile, status: 'verified', tenantId, note: '' })
  })
}

export function setProfileStatus(uid, status, note = '') {
  return runTransaction(db, async (tx) => {
    const current = (await tx.get(ref('tenantProfiles', uid))).data()
    if (!current) return
    const { tenantId, ...profile } = current
    tx.set(ref('tenantProfiles', uid), { ...profile, status, note })
  }).then(() => deleteDoc(ref('statements', uid)))
}

export const getProfileFile = async (uid) => {
  let file
  await runTransaction(db, async (tx) => { file = (await tx.get(ref('profileFiles', uid))).data() })
  return file
}

export async function deleteProfile(uid) {
  await deleteDoc(ref('statements', uid))
  await deleteDoc(ref('profileFiles', uid))
  await deleteDoc(ref('tenantProfiles', uid))
}

function statementFor(state, tenant) {
  const months = new Set([
    ...(tenant.status === 'Active' ? [thisMonth()] : []),
    ...state.rent.filter((r) => r.tenantId === tenant.id).map((r) => r.month),
    ...state.bills.filter((b) => b.shares.some((x) => x.tenantId === tenant.id)).map((b) => b.month),
  ])
  return {
    tenantId: tenant.id,
    name: tenant.name,
    room: state.rooms.find((r) => r.id === tenant.roomId)?.number ?? '',
    bed: tenant.bed,
    residency: tenant.status,
    months: [...months].sort().reverse().map((month) => {
      const account = accounts(state, month).find((a) => a.tenant.id === tenant.id)
      const bill = state.bills.find((b) => b.month === month && b.shares.some((x) => x.tenantId === tenant.id))
      return {
        month,
        items: (account?.items ?? []).map((i) => ({
          label: i.label, amount: i.amount, paid: i.paid, balance: i.balance,
          detail: i.label === 'Electricity' && bill ? `Meter ${bill.prev} to ${bill.curr} kWh at Rs. ${bill.rate}/unit` : '',
          payments: i.payments.map((p) => ({ date: p.date || '', mode: p.mode, amount: p.amount })),
        })),
      }
    }),
  }
}

// Firestore may return keys in any order, so compare with sorted keys.
const stable = (value) => JSON.stringify(value, (_, v) =>
  v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v)

// Runs while the admin panel is open: keeps each verified resident's statement up to date.
export async function syncStatements(state, profiles, statements) {
  for (const profile of profiles.filter((p) => p.status === 'verified')) {
    const tenant = state.tenants.find((t) => t.id === profile.tenantId)
    if (!tenant) {
      await deleteProfile(profile.id) // the resident record was deleted, so remove their app data too
      continue
    }
    const next = statementFor(state, tenant)
    const old = statements.find((s) => s.id === profile.id)
    const { id, updatedAt, ...current } = old ?? {}
    if (!old || stable(current) !== stable(next)) await setDoc(ref('statements', profile.id), { ...next, updatedAt: today() })
  }
}
