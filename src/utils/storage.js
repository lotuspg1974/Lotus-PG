import { inApp, sendToApp } from './app'

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

// Local calendar date (toISOString would give yesterday before 05:30 in India).
export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const typeName = (type) => (type === 1 ? 'Single Seater' : `${type}-Seater`)
export const thisMonth = () => today().slice(0, 7)
export const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`

// Whole-rupee equal split; shares always add up to the total.
export function splitAmount(total, people) {
  if (!people) return []
  const base = Math.floor(total / people)
  return Array.from({ length: people }, (_, i) => base + (i < total - base * people ? 1 : 0))
}

export const paidOf = (item) => item.payments.reduce((sum, p) => sum + p.amount, 0)
export const balanceOf = (item) => Math.max(0, item.amount - paidOf(item))
export const statusOf = (item) => (balanceOf(item) === 0 ? 'Paid' : paidOf(item) > 0 ? 'Partial' : 'Pending')

// Names can repeat, so billing always shows room, bed and the last 4 mobile digits too.
export function residentLabel(state, id) {
  const t = state.tenants.find((x) => x.id === id)
  if (!t) return 'Removed resident'
  const room = state.rooms.find((r) => r.id === t.roomId)?.number ?? 'removed'
  return `${t.name} (Room ${room}, Bed ${t.bed}, mobile ••${t.mobile.replace(/\D/g, '').slice(-4)})`
}

// Converts records saved by the first version (one payment per bill) without losing them.
export function upgrade(data) {
  const convert = (item, paid, mode, date) => {
    if (item.payments) return item
    const { paid: _p, status: _s, mode: _m, date: _d, ...rest } = item
    return { ...rest, payments: paid > 0 ? [{ id: uid(), amount: paid, mode, date }] : [] }
  }
  return {
    ...data,
    rent: data.rent.map((r) => convert(r, r.paid, r.mode, r.date)),
    bills: data.bills.map((b) => ({ ...b, shares: b.shares.map((x) => convert(x, x.status === 'Paid' ? x.amount : 0, 'Not recorded', '')) })),
    gallery: data.gallery.map((g) => (g.title === 'Study corner with Wi-Fi' ? { ...g, title: 'Common study room' } : g)),
  }
}

// Unpaid money on saved rent entries and electricity shares.
export const recordedDue = (state, tenantId) =>
  state.rent.filter((r) => r.tenantId === tenantId).reduce((s, r) => s + balanceOf(r), 0) +
  state.bills.flatMap((b) => b.shares).filter((x) => x.tenantId === tenantId).reduce((s, x) => s + balanceOf(x), 0)

// The date a past resident is due for automatic deletion.
export function deletionDate(tenant, days) {
  const [y, m, d] = tenant.checkOut.split('-').map(Number)
  return today(new Date(y, m - 1, d + days))
}

export const activeIn = (state, roomId) => state.tenants.filter((t) => t.status === 'Active' && t.roomId === roomId)
export const vacantIn = (state, room) => Math.max(0, room.type - room.occupiedBeds)

export function summarise(state) {
  return [1, 2, 3].map((type) => {
    const rooms = state.rooms.filter((r) => r.type === type)
    return {
      type,
      rooms: rooms.length,
      vacant: rooms.reduce((sum, r) => sum + vacantIn(state, r), 0),
      rent: rooms.length ? Math.min(...rooms.map((r) => r.rent)) : 0,
      maxRent: rooms.length ? Math.max(...rooms.map((r) => r.rent)) : 0,
    }
  })
}

// Ledger rows for a month: anyone who lived here during it, plus anyone with a saved entry.
export function ledger(state, month) {
  return state.tenants
    .map((t) => {
      const saved = state.rent.find((r) => r.tenantId === t.id && r.month === month)
      const lived = t.checkIn.slice(0, 7) <= month && (!t.checkOut || t.checkOut.slice(0, 7) >= month)
      if (!saved && !lived) return null
      return { tenant: t, entry: saved || { tenantId: t.id, month, amount: t.rent, payments: [] } }
    })
    .filter(Boolean)
}

export function isValidBackup(data) {
  return Boolean(data && data.version === 1 && data.details &&
    ['rooms', 'tenants', 'rent', 'bills', 'gallery'].every((k) => Array.isArray(data[k])) &&
    data.bills.every((b) => Array.isArray(b.shares)))
}

export function downloadFile(filename, content, type) {
  if (inApp()) {
    const reader = new FileReader()
    reader.onload = () => sendToApp(filename, reader.result)
    return reader.readAsDataURL(new Blob([content], { type }))
  }
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const downloadJson = (filename, data) => downloadFile(filename, JSON.stringify(data, null, 2), 'application/json')
