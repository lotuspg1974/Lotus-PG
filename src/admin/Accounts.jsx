import { useState } from 'react'
import { Mail, Printer } from 'lucide-react'
import { ledger, paidOf, balanceOf, rupees, downloadFile } from '../utils/storage'
import { reminderMail, receiptMail, sendMail } from '../utils/mail'
import { Badge } from '../components/ui'
import { markMailed } from '../data/db'

// One row per resident for the month: rent plus any electricity share.
export function accounts(state, month) {
  return ledger(state, month).map(({ tenant, entry }) => {
    const share = state.bills.filter((b) => b.month === month).flatMap((b) => b.shares).filter((x) => x.tenantId === tenant.id)
    const items = [{ label: 'Room rent', ...entry }, ...share.map((x) => ({ label: 'Electricity', ...x }))]
      .map((i) => ({ label: i.label, amount: i.amount, paid: paidOf(i), balance: balanceOf(i), payments: i.payments }))
    return {
      tenant, items,
      room: state.rooms.find((r) => r.id === tenant.roomId)?.number ?? 'removed',
      due: items.reduce((s, i) => s + i.balance, 0),
      paid: items.reduce((s, i) => s + i.paid, 0),
    }
  })
}

export default function Accounts({ state, month, kind, mailUrl }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const isDue = kind === 'due'
  const rows = accounts(state, month).filter((a) => (isDue ? a.due > 0 : a.due === 0 && a.paid > 0))
  const key = `${month}_${kind}`
  const sentInfo = (a) => a.tenant.mails?.[key]
  const withEmail = rows.filter((a) => a.tenant.email)
  const unsent = withEmail.filter((a) => !sentInfo(a))
  const alreadySent = withEmail.filter(sentInfo)
  const build = (a) => (isDue ? reminderMail : receiptMail)(a, month, state.details)

  const send = async (list) => {
    const word = isDue ? 'reminder' : 'receipt'
    if (!mailUrl) return setMessage('Set up email first: Settings → Email sending.')
    if (!window.confirm(`Email ${list.length === 1 ? `a ${word} to ${list[0].tenant.name}` : `${word}s to ${list.length} residents`}?`)) return
    setBusy(true)
    setMessage('Sending…')
    try {
      let sent = 0
      const failed = []
      for (let i = 0; i < list.length; i += 50) {
        const group = list.slice(i, i + 50)
        const result = await sendMail(mailUrl, group.map(build))
        const rejected = new Set(result.failed.map((f) => f.split(': ')[0]))
        for (const a of group.filter((x) => !rejected.has(x.tenant.email))) {
          await markMailed(a.tenant.id, key, { at: new Date().toISOString(), to: a.tenant.email, amount: isDue ? a.due : a.paid })
        }
        sent += result.sent
        failed.push(...result.failed)
      }
      setMessage(`Sent ${sent}.${failed.length ? ` Failed: ${failed.join('; ')}` : ''}`)
    } catch (err) {
      setMessage(`Not sent: ${err.message}`)
    }
    setBusy(false)
  }

  return (
    <>
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{rows.length} {isDue ? 'with dues' : 'fully paid'} · {rupees(rows.reduce((s, a) => s + (isDue ? a.due : a.paid), 0))}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy || !unsent.length} onClick={() => send(unsent)}>
            <Mail size={16} />{isDue ? 'Send reminder to all not sent' : 'Email receipt to all not sent'} ({unsent.length})
          </button>
          {alreadySent.length > 0 && <button className="btn-outline" disabled={busy} onClick={() => send(alreadySent)}>Resend to all sent ({alreadySent.length})</button>}
        </div>
        {message && <p role="status" className="w-full text-sm font-medium">{message}</p>}
      </div>
      {!rows.length && <p className="card text-slate-500">{isDue ? 'No dues for this month.' : 'Nobody has fully paid for this month yet.'}</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((a) => (
          <div key={a.tenant.id} className="card text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">{a.tenant.name}</p>
              <Badge tone={isDue ? 'red' : 'green'}>{isDue ? `Due ${rupees(a.due)}` : `Paid ${rupees(a.paid)}`}</Badge>
            </div>
            <p className="text-slate-500">Room {a.room} · {a.tenant.mobile}{a.tenant.status !== 'Active' && ' · checked out'}</p>
            <ul className="my-2">
              {a.items.map((i) => <li key={i.label}>{i.label}: {rupees(i.amount)}, paid {rupees(i.paid)}, balance {rupees(i.balance)}</li>)}
            </ul>
            <p className="break-all text-slate-500">{a.tenant.email || 'No email saved. Add it under Tenants → Edit.'}</p>
            {sentInfo(a)
              ? <p className="font-medium text-emerald-600">✓ Sent {new Date(sentInfo(a).at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} to {sentInfo(a).to} ({rupees(sentInfo(a).amount)})
                  {sentInfo(a).amount !== (isDue ? a.due : a.paid) && <span className="text-amber-600"> · amount has changed since</span>}</p>
              : <p className="text-slate-500">Not sent yet</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <button className="btn-outline" disabled={busy || !a.tenant.email} onClick={() => send([a])}><Mail size={14} />{sentInfo(a) ? 'Resend' : isDue ? 'Send reminder' : 'Email receipt'}</button>
              {!isDue && (
                <button className="btn-outline" onClick={() => { const m = receiptMail(a, month, state.details); downloadFile(`${m.number}.html`, m.html, 'text/html') }}>
                  <Printer size={14} />Download receipt
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
