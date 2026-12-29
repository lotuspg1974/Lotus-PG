import { ledger, paidOf, balanceOf, summarise, thisMonth, rupees } from '../utils/storage'

export default function Overview({ state }) {
  const [one, two, three] = summarise(state)
  const capacity = state.rooms.reduce((s, r) => s + r.type, 0)
  const vacant = one.vacant + two.vacant + three.vacant
  const rows = ledger(state, thisMonth())
  const collected = rows.reduce((s, { entry }) => s + paidOf(entry), 0)
  const pending = rows.reduce((s, { entry }) => s + balanceOf(entry), 0)
  const power = state.bills.flatMap((b) => b.shares).reduce((s, x) => s + balanceOf(x), 0)
  const cards = [
    ['Total rooms', state.rooms.length, `${one.rooms} single · ${two.rooms} two-seater · ${three.rooms} three-seater`],
    ['Bed capacity', capacity, `${capacity - vacant} occupied · ${vacant} vacant`],
    ['Rent collected this month', rupees(collected), 'Including part payments'],
    ['Rent pending this month', rupees(pending), 'Unpaid balance'],
    ['Electricity dues pending', rupees(power), 'All months'],
  ]
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map(([label, value, sub]) => (
        <div key={label} className="card">
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-700 dark:text-emerald-400">{value}</p>
          <p className="mt-1 text-xs text-slate-500">{sub}</p>
        </div>
      ))}
    </div>
  )
}
