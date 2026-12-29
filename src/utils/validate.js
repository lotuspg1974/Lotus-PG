// One place for the rules that keep bad data out. Each function returns an error message or ''.
import { today } from './storage'

export const cleanPhone = (value) => String(value || '').replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '')
export const phoneError = (value) => (/^[6-9]\d{9}$/.test(cleanPhone(value)) ? '' : 'Enter a 10-digit Indian mobile number.')
export const emailError = (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? '' : 'Enter a valid email address.')
export const moneyError = (value, label, min = 0, max = 1000000) => {
  const n = Number(value)
  return value !== '' && Number.isInteger(n) && n >= min && n <= max ? '' : `${label} must be a whole number from ${min} to ${max.toLocaleString('en-IN')}.`
}
const idRules = {
  Aadhaar: [(v) => /^\d{12}$/.test(v.replace(/\s/g, '')), 'Aadhaar number must be 12 digits.'],
  PAN: [(v) => /^[A-Z]{5}\d{4}[A-Z]$/i.test(v), 'PAN looks like ABCDE1234F.'],
}

export function tenantError(t, others) {
  if (!/^[\p{L}][\p{L} .'-]{1,59}$/u.test(t.name.trim())) return 'Enter the full name using letters only.'
  if (phoneError(t.mobile)) return `Mobile: ${phoneError(t.mobile)}`
  if (t.emergency && phoneError(t.emergency)) return `Alternate number: ${phoneError(t.emergency)}`
  if (t.emergency && cleanPhone(t.emergency) === cleanPhone(t.mobile)) return 'The alternate number must differ from the mobile number.'
  if (others.some((o) => o.status === 'Active' && cleanPhone(o.mobile) === cleanPhone(t.mobile))) return 'Another current resident already has this mobile number.'
  if (t.email && emailError(t.email)) return emailError(t.email)
  if (t.idNumber) {
    const rule = idRules[t.idType]
    if (rule ? !rule[0](t.idNumber) : t.idNumber.trim().length < 4) return rule ? rule[1] : 'The ID number is too short.'
  }
  const latest = new Date()
  latest.setDate(latest.getDate() + 30)
  if (t.checkIn < '2000-01-01' || t.checkIn > today(latest)) return 'Check-in date must be after 2000 and at most 30 days ahead.'
  return moneyError(t.rent, 'Monthly rent', 1) || moneyError(t.deposit, 'Deposit')
}

// Details that may be left empty at check-in but should be collected later.
export const missingDetails = (t) => [
  !(t.idType === 'Aadhaar' && t.idNumber) && 'Aadhaar number',
  !t.hasAadhaar && 'Aadhaar PDF',
  !t.photo && 'Photo',
  !t.emergency && 'Alternate number',
  !t.email && 'Email',
].filter(Boolean)
