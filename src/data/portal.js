// Resident app accounts: verification by the admin, and a private statement for each verified resident.
import { deleteDoc, doc, runTransaction, setDoc, collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { today, thisMonth } from '../utils/storage'
import { cleanPhone, phoneError } from '../utils/validate'
import { accounts } from '../utils/accounts'
import { bedFields } from './db'

const ref = (name, id) => doc(db, name, id)

// What the admin has already seen. Anything different later counts as an update.
const KEYS = ['name', 'fatherName', 'address', 'policeStation', 'mobile', 'emergency', 'org', 'email', 'idType', 'idNumber', 'photo', 'aadhaarAt', 'aadhaarName']
const snapshot = (p) => Object.fromEntries(KEYS.map((k) => [k, p[k] ?? '']))
const same = (k, a, b) => (['mobile', 'emergency'].includes(k) ? cleanPhone(a) === cleanPhone(b) : String(a).toLowerCase() === String(b).toLowerCase())

export function changedKeys(profile, tenant) {
  const base = profile.seen ?? { ...tenant, aadhaarAt: '', aadhaarName: profile.aadhaarName }
  return KEYS.filter((k) => profile[k] && !same(k, profile[k], base[k] ?? ''))
}

// Approves a new resident (creating the tenant in the chosen bed), or accepts an update.
export function approveProfile(uid, { tenantId, roomId, bed }) {
  return runTransaction(db, async (tx) => {
    const profile = (await tx.get(ref('tenantProfiles', uid))).data()
    if (!profile) throw new Error('This profile no longer exists.')
    const id = tenantId || uid
    const old = (await tx.get(ref('tenants', id))).data()
    const file = (await tx.get(ref('profileFiles', uid))).data()
    let next = old && { ...old }
    let room
    if (!next) {
      room = (await tx.get(ref('rooms', roomId))).data()
      if (!room || room.beds.includes(bed)) throw new Error('That bed is not free. Choose another.')
      next = {
        name: '', mobile: '', emergency: '', email: '', org: '', idType: 'Aadhaar', idNumber: '', photo: '',
        roomId, bed, rent: room.rent, deposit: 0, checkIn: today(), status: 'Active', checkOut: '', notes: '', hasAadhaar: false,
      }
    }
    for (const key of ['name', 'fatherName', 'address', 'policeStation', 'org', 'email', 'photo']) if (profile[key]) next[key] = profile[key]
    for (const key of ['mobile', 'emergency']) if (profile[key] && !phoneError(profile[key])) next[key] = cleanPhone(profile[key])
    if (profile.idNumber) Object.assign(next, { idType: profile.idType, idNumber: profile.idNumber })
    if (file?.data) {
      tx.set(ref('tenantFiles', `${id}_aadhaar`), { tenantId: id, name: file.name, data: file.data })
      next.hasAadhaar = true
    }
    if (room) tx.update(ref('rooms', roomId), bedFields([...room.beds, bed]))
    tx.set(ref('tenants', id), next)
    tx.set(ref('tenantProfiles', uid), { ...profile, status: 'verified', tenantId: id, note: '', seen: snapshot(profile) })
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

// In-app notifications, stored per app account.
const addNote = (uid, title, body) =>
  setDoc(doc(db, 'notifications', uid, 'items', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`), { title, body, createdAt: Date.now(), readAt: 0 })

export const sendNotes = (uids, title, body) => Promise.all(uids.map((uid) => addNote(uid, title, body)))

export async function notifyTenant(tenantId, title, body) {
  const found = await getDocs(query(collection(db, 'tenantProfiles'), where('tenantId', '==', tenantId)))
  await sendNotes(found.docs.map((d) => d.id), title, body)
}
