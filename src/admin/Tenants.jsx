import { useState } from 'react'
import { UserPlus, Pencil, LogOut, Search, FileText, Trash2, UserRound, TriangleAlert } from 'lucide-react'
import { activeIn, balanceOf, typeName, today, rupees, recordedDue, deletionDate } from '../utils/storage'
import { tenantError, missingDetails, cleanPhone } from '../utils/validate'
import { compressImage, readPdf, downloadDataUrl, MAX_PDF_KB } from '../utils/files'
import { Modal, Field, Badge } from '../components/ui'
import { run, saveTenant, getAadhaar, removeAadhaar, deleteTenants } from '../data/db'

// Every free bed, plus the bed currently held by the resident being edited.
const bedOptions = (state, tenant) => state.rooms.flatMap((room) => {
  const taken = activeIn(state, room.id).filter((t) => t.id !== tenant?.id).map((t) => t.bed)
  return Array.from({ length: room.type }, (_, i) => i + 1)
    .filter((bed) => !taken.includes(bed))
    .map((bed) => ({ value: `${room.id}|${bed}`, label: `Room ${room.number} · Bed ${bed} (${typeName(room.type)})`, rent: room.rent }))
})

const empty = { name: '', mobile: '', emergency: '', email: '', idType: 'Aadhaar', idNumber: '', org: '', deposit: '', photo: '', fatherName: '', address: '', policeStation: '', meterReading: '' }

function TenantForm({ state, tenant, onDone, onClose }) {
  const [beds] = useState(() => bedOptions(state, tenant))
  const [form, setForm] = useState(tenant
    ? { ...empty, ...tenant, slot: `${tenant.roomId}|${tenant.bed}` }
    : { ...empty, slot: beds[0].value, checkIn: today(), rent: beds[0].rent })
  const [pdf, setPdf] = useState(null) // { name, data }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setError('') }
  const input = (label, key, props) => <Field label={label}><input className="input" value={form[key]} onChange={set(key)} {...props} /></Field>

  const pick = async (e, handle) => {
    const file = e.target.files[0]
    if (!file) return
    setError('')
    try {
      await handle(file)
    } catch (err) {
      e.target.value = ''
      setError(err.message)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    const { slot, ...rest } = form
    const [roomId, bed] = slot.split('|')
    const record = {
      ...rest, roomId, bed: Number(bed), name: rest.name.trim().replace(/\s+/g, ' '), org: rest.org.trim(),
      email: rest.email.trim().toLowerCase(), idNumber: rest.idNumber.trim().toUpperCase(),
    }
    const problem = tenantError(record, state.tenants.filter((t) => t.id !== tenant?.id))
    if (problem) return setError(problem)
    if (!String(record.fatherName).trim() || !String(record.address).trim() || !String(record.policeStation).trim()) return setError("Enter the father's full name, permanent address and police station (thana).")
    if (String(record.meterReading).trim() === '' || !(Number(record.meterReading) >= 0)) return setError('Enter the current electricity meter reading of the room.')
    const sameName = state.tenants.some((t) => t.id !== tenant?.id && t.status === 'Active' && t.name.toLowerCase() === record.name.toLowerCase())
    if (sameName && !window.confirm(`Another resident is already named ${record.name}. Billing will tell them apart by room, bed and mobile. Save anyway?`)) return
    Object.assign(record, { mobile: cleanPhone(record.mobile), emergency: cleanPhone(record.emergency), meterReading: Number(record.meterReading), rent: Number(record.rent), deposit: Number(record.deposit) })
    if (!tenant) Object.assign(record, { status: 'Active', checkOut: '', notes: '' })
    setBusy(true)
    if (await run(saveTenant(record, pdf))) onDone()
    else setBusy(false)
  }

  return (
    <Modal title={tenant ? 'Edit resident' : 'Check in resident'} onClose={onClose}>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit} noValidate>
        <p className="text-xs text-slate-500 sm:col-span-2">Alternate number, email, ID, Aadhaar PDF and photo can be added later.</p>
        <div className="sm:col-span-2">
          <Field label="Room and bed">
            <select className="input" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value, rent: beds.find((b) => b.value === e.target.value).rent })}>
              {beds.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
            </select>
          </Field>
        </div>
        {input('Full name *', 'name', { maxLength: 60 })}
        {input("Father's full name *", 'fatherName', { maxLength: 60 })}
        <div className="sm:col-span-2"><Field label="Permanent address (with post office, district, state, PIN) *"><textarea className="input" rows="3" value={form.address} onChange={set('address')} /></Field></div>
        {input('Police station (thana) *', 'policeStation', { maxLength: 80 })}
        {input('Room meter reading at check-in (units) *', 'meterReading', { type: 'number', min: 0, step: 'any' })}
        {input('Mobile number *', 'mobile', { type: 'tel', inputMode: 'numeric', maxLength: 16 })}
        {input('Alternate / emergency number', 'emergency', { type: 'tel', inputMode: 'numeric', maxLength: 16 })}
        {input('Email', 'email', { type: 'email' })}
        {input('Company / College', 'org', { maxLength: 80 })}
        <Field label="ID proof type"><select className="input" value={form.idType} onChange={set('idType')}>{['Aadhaar', 'PAN', 'Voter ID', 'Company/College ID'].map((t) => <option key={t}>{t}</option>)}</select></Field>
        {input('ID number', 'idNumber', { maxLength: 20 })}
        {input('Check-in date *', 'checkIn', { type: 'date' })}
        {input('Security deposit paid (₹) *', 'deposit', { type: 'number', min: 0, step: 1 })}
        {input('Monthly rent (₹) *', 'rent', { type: 'number', min: 1, step: 1 })}
        <div className="sm:col-span-2">
          <Field label="Passport size photo"><input className="input" type="file" accept="image/*" onChange={(e) => pick(e, async (file) => { const photo = await compressImage(file, 320); setForm((f) => ({ ...f, photo })) })} /></Field>
          {form.photo && (
            <div className="mt-2 flex items-center gap-3">
              <img src={form.photo} alt="Resident" className="h-24 w-20 rounded-lg object-cover" />
              <button type="button" className="btn-danger" onClick={() => setForm({ ...form, photo: '' })}>Remove photo</button>
            </div>
          )}
        </div>
        <div className="sm:col-span-2">
          <Field label={`Aadhaar PDF (up to ${MAX_PDF_KB} KB)${form.hasAadhaar ? ' — already saved, choose to replace' : ''}`}>
            <input className="input" type="file" accept="application/pdf,.pdf" onChange={(e) => { setPdf(null); pick(e, async (file) => setPdf({ name: file.name, data: await readPdf(file) })) }} />
          </Field>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-red-600 sm:col-span-2">{error}</p>}
        <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </Modal>
  )
}

function CheckOutForm({ state, tenant, onDone, onClose }) {
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const rentDue = state.rent.filter((r) => r.tenantId === tenant.id).reduce((s, r) => s + balanceOf(r), 0)
  const powerDue = state.bills.flatMap((b) => b.shares).filter((x) => x.tenantId === tenant.id).reduce((s, x) => s + balanceOf(x), 0)
  return (
    <Modal title={`Check out ${tenant.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault()
        if (date < tenant.checkIn || date > today()) return window.alert('Check-out date must be between the check-in date and today.')
        if (!notes.trim()) return window.alert('Write the deposit settlement notes.')
        if (await run(saveTenant({ ...tenant, status: 'Checked-Out', checkOut: date, notes: notes.trim() }))) onDone()
      }}>
        <p className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
          Deposit held: <b>{rupees(tenant.deposit)}</b><br />Recorded rent balance: <b>{rupees(rentDue)}</b><br />Electricity balance: <b>{rupees(powerDue)}</b><br />
          <span className="text-slate-500">Months with no saved rent entry are not included. Check the Billing tab.</span>
        </p>
        <Field label="Check-out date"><input className="input" type="date" required min={tenant.checkIn} max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Deposit settlement and dues notes"><textarea className="input" rows="3" required value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <button className="btn-primary w-full">Confirm check-out</button>
      </form>
    </Modal>
  )
}

export default function Tenants({ state, cleanupDays }) {
  const [deleting, setDeleting] = useState(false)
  const [tab, setTab] = useState('Active')
  const [query, setQuery] = useState('')
  const [incompleteOnly, setIncompleteOnly] = useState(false)
  const [modal, setModal] = useState(null) // { kind: 'form' | 'out' | 'photo', tenant }
  const inTab = state.tenants.filter((t) => t.status === tab)
  const text = query.trim().toLowerCase()
  const digits = text.replace(/\D/g, '')
  const list = inTab.filter((t) =>
    (!text || t.name.toLowerCase().includes(text) || (digits && /^[\d\s+-]+$/.test(text) && cleanPhone(t.mobile).includes(cleanPhone(digits)))) &&
    (!incompleteOnly || missingDetails(t).length))
  const incomplete = inTab.filter((t) => missingDetails(t).length).length
  const full = bedOptions(state).length === 0
  const close = () => setModal(null)
  const roomNo = (id) => state.rooms.find((r) => r.id === id)?.number ?? 'removed'

  const remove = async (people, all) => {
    const due = people.reduce((s, t) => s + recordedDue(state, t.id), 0)
    const warning = `This permanently deletes ${all ? `ALL ${people.length} ${tab === 'Active' ? 'current' : 'past'} residents` : people[0].name}, with documents and payment history.` +
      `${due ? ` Unpaid balance that will be lost: ${rupees(due)}.` : ''} Export a backup first if you may need them.`
    const ok = all ? window.prompt(`${warning}\n\nType DELETE to confirm.`) === 'DELETE' : window.confirm(warning)
    if (!ok) return
    setDeleting(true)
    if (await run(deleteTenants(people.map((t) => t.id), state))) {
      const emails = people.map((t) => t.email).filter(Boolean)
      if (emails.length) window.alert(`Data deleted. To remove the app login too, open Firebase → Authentication → Users and delete: ${emails.join(', ')}`)
    }
    setDeleting(false)
  }

  const openAadhaar = async (t) => {
    try {
      const file = await getAadhaar(t.id)
      if (!file) return window.alert('The file was not found.')
      downloadDataUrl(file.data, `Aadhaar ${t.name}.pdf`)
    } catch (err) {
      window.alert(`Could not open: ${err.message}`)
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button className={tab === 'Active' ? 'btn-primary' : 'btn-outline'} onClick={() => setTab('Active')}>Current residents</button>
        <button className={tab === 'Checked-Out' ? 'btn-primary' : 'btn-outline'} onClick={() => setTab('Checked-Out')}>Past Tenants / Check-Out History</button>
        <button className="btn-accent sm:ml-auto" disabled={full} onClick={() => setModal({ kind: 'form' })}><UserPlus size={16} />{full ? 'No vacant beds' : 'Check in resident'}</button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative w-full sm:max-w-xs">
          <Search size={16} className="absolute top-3 left-3 text-slate-400" />
          <input className="input !pl-9" type="search" aria-label="Search by name or mobile" placeholder="Search name or mobile" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={incompleteOnly} onChange={(e) => setIncompleteOnly(e.target.checked)} />Incomplete details only ({incomplete})
        </label>
      </div>
      {tab === 'Checked-Out' && (
        <p className="text-sm text-slate-500">{cleanupDays
          ? `Past residents are deleted ${cleanupDays} days after check-out, the next time you open the admin panel. Anyone with an unpaid recorded balance is kept.`
          : 'Automatic deletion is off. Turn it on in Settings.'}</p>
      )}
      {inTab.length > 0 && (
        <button className="btn-danger" disabled={deleting} onClick={() => remove(inTab, true)}>
          <Trash2 size={16} />{deleting ? 'Deleting…' : `Delete all ${tab === 'Active' ? 'current' : 'past'} residents (${inTab.length})`}
        </button>
      )}
      {list.length === 0 && <p className="card text-slate-500">No matching residents.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((t) => {
          const missing = missingDetails(t)
          return (
            <div key={t.id} className={`card text-sm ${missing.length ? '!border-amber-500 !border-2' : ''}`}>
              <div className="flex gap-3">
                {t.photo
                  ? <button className="shrink-0 cursor-pointer" onClick={() => setModal({ kind: 'photo', tenant: t })}><img src={t.photo} alt={`Photo of ${t.name}`} className="h-20 w-16 rounded-lg object-cover" /></button>
                  : <div className="grid h-20 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 dark:bg-slate-800"><UserRound className="text-slate-400" /></div>}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap justify-between gap-2"><h3 className="text-base font-bold">{t.name}</h3><Badge tone={t.status === 'Active' ? 'green' : 'amber'}>{t.status}</Badge></div>
                  <p className="text-slate-500">Room {roomNo(t.roomId)} · Bed {t.bed}{t.org && ` · ${t.org}`}</p>
                  <p>Mobile: {t.mobile}</p>
                  <p>Alternate: {t.emergency || '—'}</p>
                </div>
              </div>
              <p className="mt-2 break-all">Email: {t.email || '—'}</p>
              <p>{t.idType}: {t.idNumber || '—'}</p>
              <p>Check-in: {t.checkIn}{t.checkOut && ` · Check-out: ${t.checkOut}`}</p>
              <p>Rent: {rupees(t.rent)} · Deposit: {rupees(t.deposit)}</p>
              {t.status !== 'Active' && cleanupDays > 0 && (
                <p className="font-medium text-red-600">{recordedDue(state, t.id) ? `Kept: ${rupees(recordedDue(state, t.id))} unpaid` : `Will be deleted on or after ${deletionDate(t, cleanupDays)}`}</p>
              )}
              {t.notes && <p className="mt-1 italic">{t.notes}</p>}
              {missing.length > 0 && (
                <p className="mt-2 flex gap-2 rounded-lg bg-amber-100 p-2 font-medium text-amber-900"><TriangleAlert size={16} className="shrink-0" />Missing: {missing.join(', ')}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-outline" onClick={() => setModal({ kind: 'view', tenant: t })}><UserRound size={14} />All details</button>
                <button className="btn-outline" onClick={() => setModal({ kind: 'form', tenant: t })}><Pencil size={14} />{t.status === 'Active' ? 'Edit' : 'Edit details'}</button>
                {t.hasAadhaar && <button className="btn-outline" onClick={() => openAadhaar(t)}><FileText size={14} />Aadhaar PDF</button>}
                {t.hasAadhaar && <button className="btn-danger" aria-label={`Delete Aadhaar PDF of ${t.name}`} onClick={() => window.confirm('Delete the saved Aadhaar PDF?') && run(removeAadhaar(t.id))}><Trash2 size={14} />PDF</button>}
                {t.status === 'Active' && <button className="btn-danger" onClick={() => setModal({ kind: 'out', tenant: t })}><LogOut size={14} />Check out</button>}
                <button className="btn-danger" disabled={deleting} aria-label={`Delete ${t.name}`} onClick={() => remove([t])}><Trash2 size={14} />Delete</button>
              </div>
            </div>
          )
        })}
      </div>
      {modal?.kind === 'view' && (
        <Modal title={modal.tenant.name} onClose={close}>
          {modal.tenant.photo && <img src={modal.tenant.photo} alt="" className="mb-3 h-40 rounded-lg" />}
          <dl className="space-y-1 text-sm break-words">
            {[["Father's name", 'fatherName'], ['Mobile', 'mobile'], ['Alternate', 'emergency'], ['Email', 'email'], ['Permanent address', 'address'], ['Police station', 'policeStation'], ['Company / College', 'org'], ['ID type', 'idType'], ['ID number', 'idNumber'], ['Bed', 'bed'], ['Check-in', 'checkIn'], ['Check-out', 'checkOut'], ['Meter reading at check-in', 'meterReading'], ['Rent', 'rent'], ['Deposit', 'deposit'], ['Notes', 'notes']].map(([label, key]) => (
              <div key={key}><dt className="inline font-bold">{label}: </dt><dd className="inline">{modal.tenant[key] === 0 ? 0 : modal.tenant[key] || '—'}</dd></div>
            ))}
            <div><dt className="inline font-bold">Room: </dt><dd className="inline">{roomNo(modal.tenant.roomId)}</dd></div>
          </dl>
          {modal.tenant.hasAadhaar && <button className="btn-outline mt-3" onClick={() => openAadhaar(modal.tenant)}><FileText size={14} />Aadhaar PDF</button>}
        </Modal>
      )}
      {modal?.kind === 'form' && <TenantForm state={state} tenant={modal.tenant} onDone={close} onClose={close} />}
      {modal?.kind === 'out' && <CheckOutForm state={state} tenant={modal.tenant} onDone={close} onClose={close} />}
      {modal?.kind === 'photo' && <Modal title={modal.tenant.name} onClose={close}><img src={modal.tenant.photo} alt="" className="mx-auto max-h-96 rounded-lg" /></Modal>}
    </>
  )
}
