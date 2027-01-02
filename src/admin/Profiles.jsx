import { useState } from 'react'
import { BadgeCheck, FileText, Trash2, UserRound } from 'lucide-react'
import { cleanPhone } from '../utils/validate'
import { activeIn } from '../utils/storage'
import { downloadDataUrl } from '../utils/files'
import { approveProfile, sendNotes, changedKeys, setProfileStatus, deleteProfile, getProfileFile } from '../data/portal'
import { run } from '../data/db'
import { Badge, Field } from '../components/ui'

const LABELS = { name: 'Name', fatherName: 'Father', address: 'Address', policeStation: 'Police station', mobile: 'Mobile', emergency: 'Alternate number', org: 'Company / College', email: 'Email', idType: 'ID type', idNumber: 'ID number', photo: 'Photo', aadhaarAt: 'Aadhaar PDF', aadhaarName: 'Aadhaar PDF' }

const DETAILS = [['name', 'Full name'], ['fatherName', "Father's name"], ['address', 'Permanent address'], ['policeStation', 'Police station'], ['mobile', 'Mobile'], ['emergency', 'Alternate number'], ['email', 'Email'], ['org', 'Company / College'], ['idType', 'ID type'], ['idNumber', 'ID number'], ['photo', 'Photo'], ['aadhaarName', 'Aadhaar PDF']]
const filled = (p, key) => Boolean(String(p[key] ?? '').trim())

const changesFor = (state, p) => {
  const tenant = state.tenants.find((t) => t.id === p.tenantId)
  return p.status === 'verified' && tenant ? changedKeys(p, tenant) : []
}
export const needsReview = (state, p) => p.status === 'pending' || changesFor(state, p).length > 0

function ProfileCard({ state, profile, profiles }) {
  const linked = new Set(profiles.filter((p) => p.status === 'verified' && p.id !== profile.id).map((p) => p.tenantId))
  const match = state.tenants.find((t) => t.id === (profile.tenantId || profile.id))
    ?? state.tenants.find((t) => !linked.has(t.id) && t.status === 'Active' && cleanPhone(t.mobile) === cleanPhone(profile.mobile))
  const beds = state.rooms.flatMap((r) => {
    const taken = activeIn(state, r.id).map((t) => t.bed)
    return Array.from({ length: r.type }, (_, i) => i + 1).filter((bed) => !taken.includes(bed))
      .map((bed) => ({ value: `${r.id}|${bed}`, label: `Room ${r.number} · Bed ${bed}` }))
  })
  const [slot, setSlot] = useState('')
  const [busy, setBusy] = useState(false)
  const changes = changesFor(state, profile)
  const [reject, setReject] = useState(null) // { reason, extra }
  const missing = DETAILS.filter(([key]) => !filled(profile, key)).map(([, label]) => label)
  const startReject = () => setReject({ reason: missing.length ? `Please fill: ${missing.join(', ')}.` : '', extra: '' })
  const sendReject = () => {
    const note = [reject.reason, reject.extra].map((x) => x.trim()).filter(Boolean).join(' ')
    if (!note) return window.alert('Enter a reason.')
    act(setProfileStatus(profile.id, 'rejected', note).then(() => sendNotes([profile.id], 'Profile rejected', note)))
    setReject(null)
  }
  const isUpdate = profile.status === 'verified'
  const act = async (promise) => { setBusy(true); await run(promise); setBusy(false) }
  const approve = () => {
    const [roomId, bed] = slot.split('|')
    act(approveProfile(profile.id, { tenantId: match?.id, roomId, bed: Number(bed) })
      .then(() => sendNotes([profile.id], isUpdate ? 'Update accepted' : 'Profile approved', isUpdate ? 'The owner accepted your new details.' : 'Your profile is approved. You can now see your dues.')))
  }

  const openFile = async () => {
    try {
      const file = await getProfileFile(profile.id)
      if (!file) return window.alert('No Aadhaar PDF uploaded yet.')
      downloadDataUrl(file.data, `Aadhaar ${profile.name}.pdf`)
    } catch (err) {
      window.alert(`Could not open: ${err.message}`)
    }
  }

  return (
    <div className="card space-y-3 text-sm">
      <div className="flex gap-3">
        {profile.photo ? <img src={profile.photo} alt={`Photo of ${profile.name}`} className="h-20 w-16 shrink-0 rounded-lg object-cover" />
          : <div className="grid h-20 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 dark:bg-slate-800"><UserRound /></div>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="text-base font-bold">{profile.name || 'No name'}</h3>
            <Badge tone={profile.status === 'verified' ? 'green' : profile.status === 'rejected' ? 'red' : 'amber'}>{profile.status}</Badge>
          </div>
        </div>
      </div>
      <dl className="space-y-1 break-words">
        {DETAILS.map(([key, label]) => (
          <div key={key}>
            <dt className="inline font-bold">{label}: </dt>
            <dd className={`inline ${filled(profile, key) ? '' : 'font-medium text-red-600'}`}>{!filled(profile, key) ? 'Not filled' : key === 'photo' ? 'Uploaded' : profile[key]}</dd>
          </div>
        ))}
      </dl>
      <p className="font-medium">{missing.length ? `${missing.length} not filled` : 'All details filled'}</p>
      {changes.length > 0 && <p className="font-medium text-amber-600">Updated: {[...new Set(changes.map((k) => LABELS[k]))].join(', ')}</p>}
      {match ? <p>Resident record: {match.name} · Room {state.rooms.find((r) => r.id === match.roomId)?.number ?? '?'}</p> : (
        <Field label="Room and bed">
          <select className="input" value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="">Select a room</option>
            {beds.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
        </Field>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy || (!match && !slot)} onClick={approve}><BadgeCheck size={14} />{isUpdate ? 'Accept update' : 'Approve'}</button>
        <button className="btn-outline" onClick={openFile}><FileText size={14} />Aadhaar PDF</button>
        {profile.status !== 'rejected' && (
          <button className="btn-outline" disabled={busy} onClick={startReject}>{profile.status === 'verified' ? 'Remove access' : 'Reject'}</button>
        )}
        <button className="btn-danger" disabled={busy} onClick={() => window.confirm(`Delete the app profile of ${profile.name || profile.email}?`) && act(deleteProfile(profile.id))}><Trash2 size={14} />Delete</button>
      </div>
      {reject && (
        <div className="space-y-2">
          <Field label="Reason for rejection"><textarea className="input" rows="3" value={reject.reason} onChange={(e) => setReject({ ...reject, reason: e.target.value })} /></Field>
          <Field label="Additional reason (optional)"><input className="input" maxLength={200} value={reject.extra} onChange={(e) => setReject({ ...reject, extra: e.target.value })} /></Field>
          <div className="flex gap-2">
            <button className="btn-danger" disabled={busy} onClick={sendReject}>Send rejection</button>
            <button className="btn-outline" onClick={() => setReject(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Profiles({ state, profiles }) {
  if (!profiles) return <p className="card text-slate-500">Loading app profiles… If this stays, publish the new Firestore rules.</p>
  const review = profiles.filter((p) => needsReview(state, p) || p.status === 'rejected')
  return (
    <>
      {!review.length && <p className="card text-slate-500">Nothing to review.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {review.map((p) => <ProfileCard key={p.id} state={state} profile={p} profiles={profiles} />)}
      </div>
    </>
  )
}
