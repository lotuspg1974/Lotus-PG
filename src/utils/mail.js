// Sends through the owner's own Google Apps Script (see mail/Code.gs). Free, uses the owner's Gmail.
import { auth } from '../firebase'
import { rupees } from './storage'

export const isScriptUrl = (url) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)

const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const monthName = (month) => new Date(`${month}-01T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

const table = (rows) => `<table cellpadding="8" style="border-collapse:collapse;border:1px solid #ccc">
<tr style="background:#064e3b;color:#fff"><th align="left">Item</th><th align="right">Amount</th><th align="right">Paid</th><th align="right">Balance</th></tr>
${rows.map((r) => `<tr><td style="border-top:1px solid #ccc">${escape(r.label)}</td>${[r.amount, r.paid, r.balance].map((v) => `<td align="right" style="border-top:1px solid #ccc">${rupees(v)}</td>`).join('')}</tr>`).join('')}
</table>`

export function reminderMail(account, month, details) {
  return {
    to: account.tenant.email,
    subject: `${details.name}: payment due for ${monthName(month)} (${rupees(account.due)})`,
    html: `<p>Dear ${escape(account.tenant.name)},</p><p>This is a reminder that <b>${rupees(account.due)}</b> is due for ${monthName(month)}, Room ${escape(account.room)}.</p>
${table(account.items)}<p>Please ignore this if you have just paid. Questions: ${escape(details.phone)}</p><p>${escape(details.owner)}<br>${escape(details.name)}</p>`,
  }
}

export function receiptMail(account, month, details) {
  const number = `LPG-${month.replace('-', '')}-${account.tenant.id.slice(-6).toUpperCase()}`
  const payments = account.items.flatMap((i) => i.payments.map((p) => `<li>${escape(p.date || 'No date')}: ${rupees(p.amount)} by ${escape(p.mode)} (${escape(i.label)})</li>`)).join('')
  const html = `<div style="font-family:Arial,sans-serif"><h2 style="color:#064e3b">${escape(details.name)} by ${escape(details.owner)}</h2><p>${escape(details.address)}<br>${escape(details.phone)}</p>
<h3>Payment receipt ${number}</h3><p>Received from <b>${escape(account.tenant.name)}</b>, Room ${escape(account.room)}, for ${monthName(month)}.</p>
${table(account.items)}<p><b>Total received: ${rupees(account.paid)}</b></p><ul>${payments}</ul><p>This is a computer-generated receipt.</p></div>`
  return { to: account.tenant.email, subject: `${details.name}: receipt ${number} for ${monthName(month)}`, html, pdfName: `${number}.pdf`, number }
}

export async function sendMail(url, messages) {
  const idToken = await auth.currentUser.getIdToken()
  // A plain-text body avoids a CORS preflight, which Apps Script cannot answer.
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ idToken, messages }) })
  const result = await response.json()
  if (!result.ok) throw new Error(result.error || 'The mail script refused the request.')
  return result
}
