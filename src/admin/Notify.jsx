import { useState } from 'react'
import { Send } from 'lucide-react'
import { sendNotes } from '../data/portal'
import { Field } from '../components/ui'

export default function Notify({ profiles }) {
  const residents = (profiles ?? []).filter((p) => p.status === 'verified')
  const [to, setTo] = useState('all')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const uids = to === 'all' ? residents.map((p) => p.id) : [to]
    if (!uids.length) return setMessage('No approved app users yet.')
    if (!title.trim() || !body.trim()) return setMessage('Enter a title and a message.')
    setBusy(true)
    try {
      await sendNotes(uids, title.trim(), body.trim())
      setTitle(''); setBody(''); setMessage(`Sent to ${uids.length} resident(s).`)
    } catch (err) {
      setMessage(err.message)
    }
    setBusy(false)
  }
  return (
    <form className="card grid gap-3" onSubmit={submit}>
      <Field label="Send to">
        <select className="input" value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="all">All approved residents</option>
          {residents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <Field label="Title"><input className="input" maxLength={60} required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Message"><textarea className="input" rows={3} maxLength={300} required value={body} onChange={(e) => setBody(e.target.value)} /></Field>
      <button className="btn-primary" disabled={busy}><Send size={16} />{busy ? 'Sending…' : 'Send notification'}</button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  )
}
