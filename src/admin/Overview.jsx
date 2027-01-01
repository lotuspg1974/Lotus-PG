import { useState } from 'react'
import { Field } from '../components/ui'
import { today, ledger, paidOf, balanceOf, summarise, thisMonth, rupees } from '../utils/storage'

export default function Overview({ state }) {
  const [one, two, three] = summarise(state)
  const capacity = state.rooms.reduce((s, r) => s + r.type, 0)
  const vacant = one.vacant + two.vacant + three.vacant
  const [from, setFrom] = useState(`${thisMonth()}-01`)
  const [to, setTo] = useState(today())
  const inRange = (date) => Boolean(date) && date >= from && date <= to
  const months = []
  for (let [y, m] = from.split('-').map(Number); months.length < 60; m === 12 ? (y++, m = 1) : m++) {
    const month = `${y}-${String(m).padStart(2, '0')}`
    if (!(month <= to.slice(0, 7))) break
    months.push(month)
  }
  const shares = state.bills.flatMap((b) => b.shares.map((x) => ({ ...x, month: b.month })))
  const received = (items) => items.flatMap((x) => x.payments).filter((p) => inRange(p.date)).reduce((s, p) => s + p.amount, 0)
  const pending = months.flatMap((m) => ledger(state, m)).reduce((s, { entry }) => s + balanceOf(entry), 0)
  const power = shares.filter((x) => months.includes(x.month)).reduce((s, x) => s + balanceOf(x), 0)
  const cards = [
    ['Total floors', state.details.totalFloors ?? 4, 'Change in Settings'],
    ['Total rooms', state.rooms.length, `${one.rooms} single · ${two.rooms} two-seater · ${three.rooms} three-seater`],
    ['Bed capacity', capacity, `${capacity - vacant} occupied · ${vacant} vacant`],
    ['Rent collected', rupees(received(state.rent)), 'Payments dated in this period'],
    ['Electricity collected', rupees(received(shares)), 'Payments dated in this period'],
    ['Rent pending', rupees(pending), 'Bill months in this period'],
    ['Electricity pending', rupees(power), 'Bill months in this period'],
    ['New check-ins', state.tenants.filter((t) => inRange(t.checkIn)).length, 'In this period'],
    ['Check-outs', state.tenants.filter((t) => inRange(t.checkOut)).length, 'In this period'],
  ]
  return (
    <>
    <div className="card flex flex-wrap items-end gap-3">
      <Field label="From"><input className="input" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
      <Field label="To"><input className="input" type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
      <button className="btn-outline" onClick={() => { setFrom(`${thisMonth()}-01`); setTo(today()) }}>This month</button>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map(([label, value, sub]) => (
        <div key={label} className="card">
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700 dark:text-emerald-400">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{sub}</p>
        </div>
      ))}
    </div>
    </>
  )
}
