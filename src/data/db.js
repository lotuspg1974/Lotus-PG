// All Firestore reads and writes live here.
import { useEffect, useState } from 'react'
import { collection, deleteDoc, doc, getDoc, onSnapshot, runTransaction, setDoc, updateDoc, writeBatch, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { uid } from '../utils/storage'
import { defaultDetails } from './seed'

const settingsRef = () => doc(db, 'pgSettings', 'info')
const ref = (name, id) => doc(db, name, id)
const rentId = (e) => `${e.tenantId}_${e.month}`
const billId = (b) => `${b.roomId}_${b.month}`
const without = ({ id, ...rest }) => rest

// Real-time list. Returns null until the first answer from Firestore.
function useCollection(name, enabled, onError) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    if (!db || !enabled) return setRows(null)
    return onSnapshot(collection(db, name),
      (snap) => setRows(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
      (err) => onError(`${name}: ${err.message}`))
  }, [name, enabled, onError])
  return rows
}

const byNumber = (a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0)

export function useLiveData(isAdmin) {
  const [error, setError] = useState('')
  const [details, setDetails] = useState(null)
  useEffect(() => {
    if (!db) return
    return onSnapshot(settingsRef(), (snap) => setDetails({ ...defaultDetails, ...snap.data() }), (err) => setError(`pgSettings: ${err.message}`))
  }, [])
  const [ownerPhoto, setOwnerPhoto] = useState('')
  useEffect(() => {
    if (!db) return
    return onSnapshot(ref('pgSettings', 'owner'), (snap) => setOwnerPhoto(snap.data()?.photo ?? ''), (err) => setError(`owner photo: ${err.message}`))
  }, [])
  const [cleanupDays, setCleanupDays] = useState(0)
  useEffect(() => {
    if (!db || !isAdmin) return setCleanupDays(0)
    return onSnapshot(ref('privateSettings', 'cleanup'), (snap) => setCleanupDays(snap.data()?.days ?? 0), () => setCleanupDays(0))
  }, [isAdmin])
  const [mailUrl, setMailUrl] = useState('')
  useEffect(() => {
    if (!db || !isAdmin) return setMailUrl('')
    // A missing rule here only disables email, so it does not raise the database error banner.
    return onSnapshot(ref('privateSettings', 'mail'), (snap) => setMailUrl(snap.data()?.url ?? ''), () => setMailUrl(''))
  }, [isAdmin])
  const profiles = useCollection('tenantProfiles', isAdmin, setError)
  const statements = useCollection('statements', isAdmin, setError)
  const rooms = useCollection('rooms', true, setError)
  const gallery = useCollection('gallery', true, setError)
  const tenants = useCollection('tenants', isAdmin, setError)
  const rent = useCollection('rentLedger', isAdmin, setError)
  const bills = useCollection('electricityBills', isAdmin, setError)

  return {
    error,
    publicReady: Boolean(rooms),
    adminReady: Boolean(details && rooms && gallery && tenants && rent && bills),
    ownerPhoto,
    mailUrl,
    cleanupDays,
    profiles,
    statements,
    state: {
      version: 1,
      details: details ?? defaultDetails,
      rooms: [...(rooms ?? [])].sort(byNumber),
      gallery: [...(gallery ?? [])].sort(byOrder),
      tenants: tenants ?? [],
      rent: rent ?? [],
      bills: bills ?? [],
    },
  }
}

// Shows a message instead of failing silently. Resolves to true on success.
export async function run(promise) {
  try {
    await promise
    return true
  } catch (err) {
    window.alert(`Not saved: ${err.message}`)
    return false
  }
}

async function commit(operations) {
  for (let i = 0; i < operations.length; i += 400) {
    const batch = writeBatch(db)
    operations.slice(i, i + 400).forEach((op) => op(batch))
    await batch.commit()
  }
}

export const saveDetails = (details) => setDoc(settingsRef(), details)

export const saveOwnerPhoto = (photo) => setDoc(ref('pgSettings', 'owner'), { photo })
export const removeOwnerPhoto = () => deleteDoc(ref('pgSettings', 'owner'))
export const saveMailUrl = (url) => setDoc(ref('privateSettings', 'mail'), { url })
export const getAadhaar = async (tenantId) => (await getDoc(ref('tenantFiles', `${tenantId}_aadhaar`))).data()
export const removeAadhaar = (tenantId) => runTransaction(db, async (tx) => {
  const tenant = (await tx.get(ref('tenants', tenantId))).data()
  if (tenant) tx.set(ref('tenants', tenantId), { ...tenant, hasAadhaar: false })
  tx.delete(ref('tenantFiles', `${tenantId}_aadhaar`))
})

export const addPhoto = (photo) => setDoc(ref('gallery', uid()), { ...photo, order: Date.now() })
export const editPhoto = (id, patch) => updateDoc(ref('gallery', id), patch)
export const deletePhoto = (id) => deleteDoc(ref('gallery', id))

// `beds` holds only bed numbers (no names), so visitors can safely read vacancies.
export const bedFields = (beds) => ({ beds, occupiedBeds: beds.length })

export function saveRoom({ id, number, floor, type, rent, meter }) {
  const fields = { number, floor, type, capacity: type, rent, meter }
  if (!id) return setDoc(ref('rooms', uid()), { ...fields, ...bedFields([]) })
  return runTransaction(db, async (tx) => {
    const room = (await tx.get(ref('rooms', id))).data()
    if (!room) throw new Error('This room was removed on another device.')
    if (room.beds.some((bed) => bed > type)) throw new Error('A resident is in a higher bed number. Move or check them out first.')
    tx.update(ref('rooms', id), fields)
  })
}

export async function deleteRoom(roomId, bills) {
  await runTransaction(db, async (tx) => {
    const room = (await tx.get(ref('rooms', roomId))).data()
    if (room?.occupiedBeds) throw new Error('This room has residents. Check them out first.')
    tx.delete(ref('rooms', roomId))
  })
  await commit(bills.filter((x) => x.roomId === roomId).map((x) => (b) => b.delete(ref('electricityBills', x.id))))
}

// Check-in, edit, room move and check-out. The transaction stops two devices filling one bed.
export function saveTenant(tenant, aadhaar) {
  const id = tenant.id || uid()
  return runTransaction(db, async (tx) => {
    const old = tenant.id ? (await tx.get(ref('tenants', id))).data() : null
    if (tenant.id && !old) throw new Error('This resident was removed.')
    if (old && old.status !== 'Active' && tenant.status === 'Active') throw new Error('This resident was already checked out.')
    // Past residents' details can be completed without touching any bed.
    const movesBeds = !old || old.status === 'Active'
    const roomIds = movesBeds ? [...new Set([old?.roomId, tenant.roomId].filter(Boolean))] : []
    const beds = {}
    for (const roomId of roomIds) {
      const snap = await tx.get(ref('rooms', roomId))
      if (!snap.exists()) throw new Error('That room no longer exists.')
      beds[roomId] = [...snap.data().beds]
    }
    if (old && movesBeds) beds[old.roomId] = beds[old.roomId].filter((bed) => bed !== old.bed)
    if (tenant.status === 'Active') {
      if (beds[tenant.roomId].includes(tenant.bed)) throw new Error('That bed was just taken. Choose another.')
      beds[tenant.roomId].push(tenant.bed)
    }
    roomIds.forEach((roomId) => tx.update(ref('rooms', roomId), bedFields(beds[roomId])))
    if (aadhaar) tx.set(ref('tenantFiles', `${id}_aadhaar`), { tenantId: id, name: aadhaar.name, data: aadhaar.data })
    tx.set(ref('tenants', id), without({ ...tenant, ...(old?.mails && { mails: old.mails }), hasAadhaar: Boolean(aadhaar) || Boolean(old?.hasAadhaar) }))
  })
}

// Read-then-write inside a transaction so payments from two devices are not lost.
function change(name, id, fallback, update) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(name, id))
    const current = snap.exists() ? snap.data() : fallback
    if (!current) throw new Error('This record was removed on another device.')
    tx.set(ref(name, id), without(update(current)))
  })
}

export const changeRent = (entry, update) => change('rentLedger', entry.id || rentId(entry), entry, update)
export const changeShare = (bill, tenantId, update) => change('electricityBills', bill.id, null,
  (current) => ({ ...current, shares: current.shares.map((x) => (x.tenantId === tenantId ? update(x) : x)) }))

export function saveBill(bill, updateMeter) {
  const id = bill.id || billId(bill)
  return runTransaction(db, async (tx) => {
    const old = (await tx.get(ref('electricityBills', id))).data()
    const shares = bill.shares.map((x) => ({ ...x, payments: old?.shares.find((o) => o.tenantId === x.tenantId)?.payments ?? [] }))
    tx.set(ref('electricityBills', id), without({ ...bill, shares }))
    if (updateMeter) tx.update(ref('rooms', bill.roomId), { meter: bill.curr })
  })
}
export const deleteBill = (id) => deleteDoc(ref('electricityBills', id))

// Replaces everything with a backup file (including backups from the old browser-only version).
export async function importBackup(data) {
  const names = ['rooms', 'gallery', 'tenants', 'rentLedger', 'electricityBills']
  const rooms = data.rooms.map((room) => {
    const beds = data.tenants.filter((t) => t.status === 'Active' && t.roomId === room.id).map((t) => t.bed)
    return { ...room, capacity: room.type, ...bedFields(beds) }
  })
  const incoming = {
    rooms,
    gallery: data.gallery.map((g, i) => ({ ...g, order: g.order ?? i })),
    tenants: data.tenants,
    rentLedger: data.rent.map((e) => ({ ...e, id: rentId(e) })),
    electricityBills: data.bills.map((b) => ({ ...b, id: billId(b) })),
  }
  const operations = [(b) => b.set(settingsRef(), { ...defaultDetails, ...data.details })]
  for (const name of names) {
    const keep = new Set(incoming[name].map((x) => x.id))
    const existing = await getDocs(collection(db, name))
    incoming[name].forEach((x) => operations.push((b) => b.set(ref(name, x.id), without(x))))
    existing.docs.filter((d) => !keep.has(d.id)).forEach((d) => operations.push((b) => b.delete(d.ref)))
  }
  await commit(operations)
}

export const saveCleanupDays = (days) => setDoc(ref('privateSettings', 'cleanup'), { days })

// Remembers when each reminder or receipt was sent, on the resident's own record.
export const markMailed = (tenantId, key, info) => runTransaction(db, async (tx) => {
  const tenant = (await tx.get(ref('tenants', tenantId))).data()
  if (tenant) tx.set(ref('tenants', tenantId), { ...tenant, mails: { ...tenant.mails, [key]: info } })
})

// Permanently removes residents with their documents, payments and electricity shares, and frees beds.
// The resident record goes last, so an interrupted delete can simply be run again.
export async function deleteTenants(ids, { rent, bills }) {
  const gone = new Set(ids)
  await commit(rent.filter((r) => gone.has(r.tenantId)).map((r) => (b) => b.delete(ref('rentLedger', r.id))))
  for (const bill of bills.filter((x) => x.shares.some((share) => gone.has(share.tenantId)))) {
    await runTransaction(db, async (tx) => {
      const current = (await tx.get(ref('electricityBills', bill.id))).data()
      if (!current) return
      const shares = current.shares.filter((share) => !gone.has(share.tenantId))
      if (shares.length) tx.set(ref('electricityBills', bill.id), { ...current, shares })
      else tx.delete(ref('electricityBills', bill.id))
    })
  }
  // App account data. The login itself can only be deleted in the Firebase console.
  for (const id of ids) {
    const accounts = await getDocs(query(collection(db, 'tenantProfiles'), where('tenantId', '==', id)))
    for (const account of accounts.docs) {
      const notes = await getDocs(collection(db, 'notifications', account.id, 'items'))
      await commit([...notes.docs.map((n) => n.ref), ref('profileFiles', account.id), ref('statements', account.id), account.ref].map((r) => (b) => b.delete(r)))
    }
  }
  for (const id of ids) {
    await runTransaction(db, async (tx) => {
      const tenant = (await tx.get(ref('tenants', id))).data()
      if (!tenant) return
      if (tenant.status === 'Active') {
        const room = (await tx.get(ref('rooms', tenant.roomId))).data()
        if (room) tx.update(ref('rooms', tenant.roomId), bedFields(room.beds.filter((bed) => bed !== tenant.bed)))
      }
      tx.delete(ref('tenantFiles', `${id}_aadhaar`))
      tx.delete(ref('tenants', id))
    })
  }
}
