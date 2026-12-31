import { useState } from 'react'
import { BadgeCheck, FileText, Trash2, UserRound } from 'lucide-react'
import { cleanPhone } from '../utils/validate'
import { downloadDataUrl } from '../utils/files'
import { verifyProfile, setProfileStatus, deleteProfile, getProfileFile } from '../data/portal'
import { run } from '../data/db'
import { Badge, Field } from '../components/ui'

function ProfileCard({ state, profile, profiles }) {
  const linked = new Set(profiles.filter((p) => p.status === 'verified' && p.id !== profile.id).map((p) => p.tenantId))
  const options = state.tenants.filter((t) => !linked.has(t.id))
  const match = options.find((t) => t.status === 'Active' && cleanPhone(t.mobile) === cleanPhone(profile.mobile))
  const [choice, setChoice] = useState('')
  const [busy, setBusy] = useState(false)
  const tenantId = choice || profile.tenantId || match?.id || ''
  const tenant = state.tenants.find((t) => t.id === tenantId)
  const room = (t) => state.rooms.find((r) => r.id === t.roomId)?.number ?? '?'
  const act = async (promise) => { setBusy(true); await run(promise); setBusy(false) }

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
          <p>Mobile: {profile.mobile || '—'} · Alternate: {profile.emergency || '—'}</p>
          <p className="break-all">{profile.email}</p>
          <p>{profile.org}</p>
          <p>{profile.idType}: {profile.idNumber || '—'}</p>
        </div>
      </div>
      <Field label="Resident record">
        <select className="input" value={tenantId} disabled={profile.status === 'verified'} onChange={(e) => setChoice(e.target.value)}>
          <option value="">Select the matching resident</option>
          {options.map((t) => <option key={t.id} value={t.id}>{t.name} · Room {room(t)} · {t.mobile}{t.status !== 'Active' ? ' (past)' : ''}</option>)}
        </select>
      </Field>
      {!match && profile.status !== 'verified' && <p className="text-amber-600">No current resident has this mobile number. Check them in under Tenants first, or confirm their identity before linking.</p>}
      {tenant && cleanPhone(tenant.mobile) !== cleanPhone(profile.mobile) && <p className="text-amber-600">The mobile numbers do not match. Confirm this is the same person.</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy || !tenantId} onClick={() => {
          if (window.confirm(`Give ${profile.email} access to ${tenant.name}'s dues and receipts?`)) act(verifyProfile(profile.id, tenantId))
        }}><BadgeCheck size={14} />{profile.status === 'verified' ? 'Copy new details' : 'Verify'}</button>
        <button className="btn-outline" onClick={openFile}><FileText size={14} />Aadhaar PDF</button>
        {profile.status !== 'rejected' && (
          <button className="btn-outline" disabled={busy} onClick={() => {
            const note = window.prompt(profile.status === 'verified' ? 'Reason for removing access:' : 'What should the resident correct?', '')
            if (note) act(setProfileStatus(profile.id, 'rejected', note))
          }}>{profile.status === 'verified' ? 'Remove access' : 'Reject'}</button>
        )}
        <button className="btn-danger" disabled={busy} onClick={() => window.confirm(`Delete the app profile of ${profile.name || profile.email}?`) && act(deleteProfile(profile.id))}><Trash2 size={14} />Delete</button>
      </div>
    </div>
  )
}

export default function Profiles({ state, profiles }) {
  const order = { pending: 0, rejected: 1, verified: 2 }
  if (!profiles) return <p className="card text-slate-500">Loading app profiles… If this stays, publish the new Firestore rules.</p>
  if (!profiles.length) return <p className="card text-slate-500">No residents have signed up in the app yet.</p>
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {[...profiles].sort((a, b) => order[a.status] - order[b.status]).map((p) => <ProfileCard key={p.id} state={state} profile={p} profiles={profiles} />)}
    </div>
  )
}
