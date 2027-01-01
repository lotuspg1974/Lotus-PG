import { useState } from 'react'
import { Plus, Pencil, Trash2, BedSingle } from 'lucide-react'
import { activeIn, rupees, typeName } from '../utils/storage'
import { Modal, Field } from '../components/ui'
import { moneyError } from '../utils/validate'
import { run, saveRoom, deleteRoom } from '../data/db'

const blank = { number: '', floor: 'Ground', type: 2, rent: '', meter: '' }

const floorNames = (count) => Array.from({ length: Number(count) }, (_, i) => (i === 0 ? 'Ground' : `${i}${['th', 'st', 'nd', 'rd'][i % 10 < 4 && (i < 11 || i > 13) ? i % 10 : 0]}`))

export default function Rooms({ state }) {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const open = (room) => { setError(''); setForm(room) }

  const save = async (e) => {
    e.preventDefault()
    const room = { ...form, number: form.number.trim(), type: Number(form.type), rent: Number(form.rent), meter: Number(form.meter) }
    const problem = moneyError(form.rent, 'Rent', 500, 100000)
    if (problem) return setError(problem)
    if (!(room.meter >= 0)) return setError('The meter reading cannot be negative.')
    if (!/^[A-Za-z0-9 /-]{1,12}$/.test(room.number) && room.number) return setError('Room number can use up to 12 letters, digits, spaces, - or /.')
    if (!room.number) return setError('Enter a room number or name.')
    if (state.rooms.some((r) => r.id !== room.id && r.number.toLowerCase() === room.number.toLowerCase())) return setError('That room number already exists.')
    if (activeIn(state, room.id).some((t) => t.bed > room.type)) return setError('A resident is in a higher bed number. Move or check them out first.')
    if (await run(saveRoom(room))) setForm(null)
  }

  const remove = (room) => {
    const count = activeIn(state, room.id).length
    if (count) return window.alert(`Room ${room.number} has ${count} active resident(s). Check them out before removing it.`)
    if (window.confirm(`Remove room ${room.number}? Its electricity bills will be deleted too.`)) {
      run(deleteRoom(room.id, state.bills))
    }
  }

  return (
    <>
      <button className="btn-primary" onClick={() => open(blank)}><Plus size={16} />Add room</button>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {state.rooms.map((room) => {
          const tenants = activeIn(state, room.id)
          const free = room.type - tenants.length
          return (
            <div key={room.id} className="card">
              <div className="flex justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">Room {room.number}</h3>
                  <p className="text-xs text-slate-500">{room.floor} floor · {typeName(room.type)} · {rupees(room.rent)}/bed · Meter {room.meter} kWh</p>
                </div>
                <div className="flex gap-1 self-start">
                  <button className="btn-outline !p-2" aria-label={`Edit room ${room.number}`} onClick={() => open(room)}><Pencil size={15} /></button>
                  <button className="btn-danger !p-2" aria-label={`Remove room ${room.number}`} onClick={() => remove(room)}><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                {Array.from({ length: room.type }, (_, i) => {
                  const t = tenants.find((x) => x.bed === i + 1)
                  return (
                    <div key={i} title={t ? t.name : 'Vacant'} className={`flex-1 rounded-xl border-2 p-2 text-center text-xs ${t ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950' : 'border-dashed border-slate-300 dark:border-slate-700'}`}>
                      <BedSingle className="mx-auto" size={20} /><span className="block truncate">{t ? t.name : 'Vacant'}</span>
                    </div>
                  )
                })}
              </div>
              <p className="mt-2 text-sm font-semibold">{tenants.length}/{room.type} Occupied{free > 0 && ` - ${free} Vacant`}</p>
            </div>
          )
        })}
      </div>
      {form && (
        <Modal title={form.id ? 'Edit room' : 'Add room'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="Room number / name"><input className="input" required value={form.number} onChange={set('number')} /></Field>
            <Field label="Floor"><select className="input" value={form.floor} onChange={set('floor')}>{[...new Set([...floorNames(state.details.totalFloors ?? 4), form.floor])].map((f) => <option key={f}>{f}</option>)}</select></Field>
            <Field label="Room type"><select className="input" value={form.type} onChange={set('type')}><option value="1">Single Seater</option><option value="2">2-Seater</option><option value="3">3-Seater</option></select></Field>
            <Field label="Monthly rent per bed (₹)"><input className="input" type="number" min="500" required value={form.rent} onChange={set('rent')} /></Field>
            <Field label="Meter reading (kWh)"><input className="input" type="number" min="0" step="0.1" required value={form.meter} onChange={set('meter')} /></Field>
            {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
            <button className="btn-primary sm:col-span-2">Save room</button>
          </form>
        </Modal>
      )}
    </>
  )
}
