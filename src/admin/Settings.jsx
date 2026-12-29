import { useState } from 'react'
import { Download, Upload, Trash2 } from 'lucide-react'
import { today, downloadJson, isValidBackup, upgrade } from '../utils/storage'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { auth } from '../firebase'
import { run, saveDetails, addPhoto as createPhoto, editPhoto, deletePhoto, importBackup } from '../data/db'
import { Field } from '../components/ui'

const detailFields = [
  ['headline', 'Landing page headline'], ['notice', 'Notice banner (empty hides it)'], ['rentNote', 'Rent highlight'],
  ['rent1', 'Single Seater rent shown on website (₹ per bed)', 'number'], ['deposit1', 'Single Seater security deposit (₹)', 'number'],
  ['rent2', '2-Seater rent shown on website (₹ per bed)', 'number'], ['deposit2', '2-Seater security deposit (₹)', 'number'],
  ['rent3', '3-Seater rent shown on website (₹ per bed)', 'number'], ['deposit3', '3-Seater security deposit (₹)', 'number'],
  ['name', 'PG name'], ['owner', 'Owner name'], ['phone', 'Phone / WhatsApp (with +91)'], ['email', 'Email', 'email'],
  ['address', 'Address'], ['plusCode', 'Google Plus Code'], ['mapsUrl', 'Google Maps link', 'url'], ['apkUrl', 'APK download URL'],
]

const Section = ({ title, children }) => <section className="card space-y-3"><h2 className="text-lg font-bold">{title}</h2>{children}</section>

function ChangePassword() {
  const empty = { current: '', next: '', confirm: '' }
  const [form, setForm] = useState(empty)
  const [message, setMessage] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (form.next.length < 10) return setMessage('Use at least 10 characters.')
    if (form.next !== form.confirm) return setMessage('New entries do not match.')
    try {
      await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, form.current))
      await updatePassword(auth.currentUser, form.next)
      setForm(empty)
      setMessage('Password changed.')
    } catch (err) {
      setMessage(err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' ? 'Current password is incorrect.' : err.message)
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      {[['current', 'Current Password'], ['next', 'New Password'], ['confirm', 'Confirm New Password']].map(([key, label]) => (
        <Field key={key} label={label}>
          <input className="input" type="password" required autoComplete={key === 'current' ? 'current-password' : 'new-password'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        </Field>
      ))}
      <button className="btn-primary">Change password</button>
      {message && <p role="status" className="text-sm font-medium sm:col-span-3">{message}</p>}
    </form>
  )
}

export default function Settings({ state }) {
  const [details, setDetails] = useState(state.details)
  const [photo, setPhoto] = useState({ url: '', title: '', category: 'Rooms' })
  const [saved, setSaved] = useState('')

  const addPhoto = async (e) => {
    e.preventDefault()
    if (await run(createPhoto(photo))) setPhoto({ url: '', title: '', category: photo.category })
  }

  const importFile = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    let data
    try {
      data = JSON.parse(await file.text())
      if (!isValidBackup(data)) throw new Error('invalid')
      data = upgrade(data)
    } catch {
      return window.alert('That file is not a valid Lotus PG backup.')
    }
    if (!window.confirm('Replace ALL online records with this backup? Export a backup of the current records first.')) return
    if (await run(importBackup(data))) {
      setDetails((d) => ({ ...d, ...data.details }))
      window.alert('Backup imported.')
    }
  }

  const clearSamples = () => {
    if (!window.confirm('Remove all sample residents and their rent and electricity records?')) return
    const ids = new Set(state.tenants.filter((t) => t.sample).map((t) => t.id))
    run(importBackup({
      ...state,
      tenants: state.tenants.filter((t) => !ids.has(t.id)),
      rent: state.rent.filter((r) => !ids.has(r.tenantId)),
      bills: state.bills.map((b) => ({ ...b, shares: b.shares.filter((x) => !ids.has(x.tenantId)) })).filter((b) => b.shares.length),
    }))
  }

  return (
    <>
      <Section title="PG details and notice">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
          e.preventDefault()
          if (await run(saveDetails({ ...details, deposit1: Number(details.deposit1), deposit2: Number(details.deposit2), deposit3: Number(details.deposit3) }))) setSaved('Saved.')
        }}>
          {detailFields.map(([key, label, type = 'text']) => (
            <Field key={key} label={label}>
              <input className="input" type={type} required={key !== 'notice' && !key.startsWith('rent')} min={type === 'number' ? 0 : undefined} value={details[key]} onChange={(e) => { setDetails({ ...details, [key]: e.target.value }); setSaved('') }} />
            </Field>
          ))}
          <button className="btn-primary">Save details</button>
          <p role="status" className="self-center text-sm">{saved}</p>
        </form>
        <p className="text-xs text-slate-500">Leave a website rent empty to show the rent (or range) from Rooms. This changes the website only, not what residents are billed.</p>
      </Section>

      <Section title="Photo gallery">
        <form className="grid gap-3 sm:grid-cols-4" onSubmit={addPhoto}>
          <div className="sm:col-span-2"><Field label="Photo URL (https://… or ./gallery/name.jpg)"><input className="input" required pattern="(https://|\./).+" value={photo.url} onChange={(e) => setPhoto({ ...photo, url: e.target.value })} /></Field></div>
          <Field label="Title"><input className="input" required value={photo.title} onChange={(e) => setPhoto({ ...photo, title: e.target.value })} /></Field>
          <Field label="Category"><select className="input" value={photo.category} onChange={(e) => setPhoto({ ...photo, category: e.target.value })}>{['Rooms', 'Exterior', 'Amenities'].map((c) => <option key={c}>{c}</option>)}</select></Field>
          <button className="btn-primary">Add photo</button>
        </form>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {state.gallery.map((g) => (
            <div key={g.id} className="space-y-2 rounded-xl border border-slate-200 p-2 dark:border-slate-800">
              <img src={g.url} alt={g.title} className="aspect-[10/7] w-full rounded-lg object-cover" />
              <input key={g.title} className="input" aria-label="Photo title" defaultValue={g.title} onBlur={(e) => e.target.value !== g.title && run(editPhoto(g.id, { title: e.target.value }))} />
              <div className="flex gap-2">
                <select className="input" aria-label="Category" value={g.category} onChange={(e) => run(editPhoto(g.id, { category: e.target.value }))}>{['Rooms', 'Exterior', 'Amenities'].map((c) => <option key={c}>{c}</option>)}</select>
                <button className="btn-danger !p-2" aria-label={`Delete ${g.title}`} onClick={() => window.confirm('Delete this photo?') && run(deletePhoto(g.id))}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Backup">
        <p className="text-sm">The backup includes resident phone and ID numbers. Keep it private and never upload it to GitHub.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => downloadJson(`lotus-pg-backup-${today()}.json`, state)}><Download size={16} />Export Data Backup</button>
          <label className="btn-outline"><Upload size={16} />Import Backup<input type="file" accept="application/json,.json" className="sr-only" onChange={importFile} /></label>
          {state.tenants.some((t) => t.sample) && <button className="btn-danger" onClick={clearSamples}><Trash2 size={16} />Remove sample residents</button>}
        </div>
      </Section>

      <Section title="Change Admin Password"><ChangePassword /></Section>
    </>
  )
}
