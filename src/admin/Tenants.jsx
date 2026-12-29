import { useState } from 'react'
import { UserPlus, Pencil, LogOut } from 'lucide-react'
import { activeIn, balanceOf, typeName, today, rupees } from '../utils/storage'
import { Modal, Field, Badge } from '../components/ui'
import { run, saveTenant } from '../data/db'

// Every free bed, plus the bed currently held by the resident being edited.
const bedOptions = (state, tenant) => state.rooms.flatMap((room) => {
  const taken = activeIn(state, room.id).filter((t) => t.id !== tenant?.id).map((t) => t.bed)
  return Array.from({ length: room.type }, (_, i) => i + 1)
    .filter((bed) => !taken.includes(bed))
    .map((bed) => ({ value: `${room.id}|${bed}`, label: `Room ${room.number} · Bed ${bed} (${typeName(room.type)})`, rent: room.rent }))
})

function TenantForm({ state, tenant, onSave, onClose }) {
  const [beds] = useState(() => bedOptions(state, tenant))
  const [form, setForm] = useState(tenant
    ? { ...tenant, slot: `${tenant.roomId}|${tenant.bed}` }
    : { slot: beds[0].value, name: '', mobile: '', emergency: '', idType: 'Aadhaar', idNumber: '', org: '', checkIn: today(), deposit: '', rent: beds[0].rent })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const input = (label, key, props) => <Field label={label}><input className="input" required value={form[key]} onChange={set(key)} {...props} /></Field>
  const phone = { type: 'tel', pattern: '[+0-9 ]{10,16}', title: '10 to 16 digits' }
  return (
    <Modal title={tenant ? 'Edit resident' : 'Check in resident'} onClose={onClose}>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
        e.preventDefault()
        const { slot, ...rest } = form
        const [roomId, bed] = slot.split('|')
        const sameName = state.tenants.some((t) => t.id !== tenant?.id && t.status === 'Active' && t.name.trim().toLowerCase() === rest.name.trim().toLowerCase())
        if (sameName && !window.confirm(`Another resident is already named ${rest.name.trim()}. Billing will tell them apart by room, bed and mobile. Save anyway?`)) return
        onSave({ ...rest, roomId, bed: Number(bed), rent: Number(form.rent), deposit: Number(form.deposit) })
      }}>
        <div className="sm:col-span-2">
          <Field label="Room and bed">
            <select className="input" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value, rent: beds.find((b) => b.value === e.target.value).rent })}>
              {beds.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
            </select>
          </Field>
        </div>
        {input('Full name', 'name')}
        {input('Mobile number', 'mobile', phone)}
        {input('Emergency contact', 'emergency', phone)}
        {input('Company / College', 'org')}
        <Field label="ID proof type"><select className="input" value={form.idType} onChange={set('idType')}>{['Aadhaar', 'PAN', 'Voter ID', 'Company/College ID'].map((t) => <option key={t}>{t}</option>)}</select></Field>
        {input('ID number', 'idNumber')}
        {input('Check-in date', 'checkIn', { type: 'date' })}
        {input('Security deposit paid (₹)', 'deposit', { type: 'number', min: 0 })}
        {input('Monthly rent (₹)', 'rent', { type: 'number', min: 0 })}
        <button className="btn-primary sm:col-span-2">Save</button>
      </form>
    </Modal>
  )
}

function CheckOutForm({ state, tenant, onSave, onClose }) {
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const rentDue = state.rent.filter((r) => r.tenantId === tenant.id).reduce((s, r) => s + balanceOf(r), 0)
  const powerDue = state.bills.flatMap((b) => b.shares).filter((x) => x.tenantId === tenant.id).reduce((s, x) => s + balanceOf(x), 0)
  return (
    <Modal title={`Check out ${tenant.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSave({ ...tenant, status: 'Checked-Out', checkOut: date, notes }) }}>
        <p className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
          Deposit held: <b>{rupees(tenant.deposit)}</b><br />Recorded rent balance: <b>{rupees(rentDue)}</b><br />Electricity balance: <b>{rupees(powerDue)}</b><br />
          <span className="text-slate-500">Months with no saved rent entry are not included. Check the Billing tab.</span>
        </p>
        <Field label="Check-out date"><input className="input" type="date" required min={tenant.checkIn} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Deposit settlement and dues notes"><textarea className="input" rows="3" required value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <button className="btn-primary w-full">Confirm check-out</button>
      </form>
    </Modal>
  )
}

export default function Tenants({ state }) {
  const [tab, setTab] = useState('Active')
  const [modal, setModal] = useState(null) // { kind: 'form' | 'out', tenant }
  const list = state.tenants.filter((t) => t.status === tab)
  const full = bedOptions(state).length === 0
  const save = async (tenant) => {
    const record = tenant.id ? tenant : { ...tenant, status: 'Active', checkOut: '', notes: '' }
    if (await run(saveTenant(record))) setModal(null)
  }
  const roomNo = (id) => state.rooms.find((r) => r.id === id)?.number ?? 'removed'

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button className={tab === 'Active' ? 'btn-primary' : 'btn-outline'} onClick={() => setTab('Active')}>Current residents</button>
        <button className={tab === 'Checked-Out' ? 'btn-primary' : 'btn-outline'} onClick={() => setTab('Checked-Out')}>Past Tenants / Check-Out History</button>
        <button className="btn-accent sm:ml-auto" disabled={full} onClick={() => setModal({ kind: 'form' })}><UserPlus size={16} />{full ? 'No vacant beds' : 'Check in resident'}</button>
      </div>
      {list.length === 0 && <p className="card text-slate-500">No residents here yet.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((t) => (
          <div key={t.id} className="card text-sm">
            <div className="flex justify-between gap-2"><h3 className="text-base font-bold">{t.name}</h3><Badge tone={t.status === 'Active' ? 'green' : 'amber'}>{t.status}</Badge></div>
            <p className="text-slate-500">Room {roomNo(t.roomId)} · Bed {t.bed} · {t.org}</p>
            <p className="mt-2">Mobile: {t.mobile} · Emergency: {t.emergency}</p>
            <p>{t.idType}: {t.idNumber}</p>
            <p>Check-in: {t.checkIn}{t.checkOut && ` · Check-out: ${t.checkOut}`}</p>
            <p>Rent: {rupees(t.rent)} · Deposit: {rupees(t.deposit)}</p>
            {t.notes && <p className="mt-1 italic">{t.notes}</p>}
            {t.status === 'Active' && (
              <div className="mt-3 flex gap-2">
                <button className="btn-outline" onClick={() => setModal({ kind: 'form', tenant: t })}><Pencil size={14} />Edit</button>
                <button className="btn-danger" onClick={() => setModal({ kind: 'out', tenant: t })}><LogOut size={14} />Check out</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {modal?.kind === 'form' && <TenantForm state={state} tenant={modal.tenant} onSave={save} onClose={() => setModal(null)} />}
      {modal?.kind === 'out' && <CheckOutForm state={state} tenant={modal.tenant} onSave={save} onClose={() => setModal(null)} />}
    </>
  )
}
