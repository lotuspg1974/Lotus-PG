import { useState } from 'react'
import { LayoutDashboard, BedDouble, Users, ReceiptIndianRupee, Settings, LogOut, Globe } from 'lucide-react'
import { Brand, ThemeToggle } from '../components/ui'
import Overview from './Overview'
import Rooms from './Rooms'
import Tenants from './Tenants'
import Billing from './Billing'
import SettingsPanel from './Settings'
import { run, initialiseDefaults } from '../data/db'

const tabs = [
  ['Overview', LayoutDashboard, Overview], ['Rooms', BedDouble, Rooms], ['Tenants', Users, Tenants],
  ['Billing', ReceiptIndianRupee, Billing], ['Settings', Settings, SettingsPanel],
]

export default function AdminDashboard({ state, ready, error, theme, onView, onLogout }) {
  const [tab, setTab] = useState('Overview')
  const [busy, setBusy] = useState(false)
  const Panel = tabs.find(([name]) => name === tab)[2]
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-slate-200 bg-white p-3 md:sticky md:top-0 md:h-screen md:w-56 md:border-r md:border-b-0 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2"><Brand /><ThemeToggle {...theme} /></div>
        <nav className="mt-3 flex gap-1 overflow-x-auto md:flex-col">
          {tabs.map(([name, Icon]) => (
            <button key={name} onClick={() => setTab(name)} aria-current={tab === name ? 'page' : undefined}
              className={`btn shrink-0 md:justify-start ${tab === name ? 'bg-emerald-700 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
              <Icon size={18} />{name}
            </button>
          ))}
          <button className="btn shrink-0 md:mt-4 md:justify-start" onClick={onView}><Globe size={18} />View website</button>
          <button className="btn shrink-0 text-red-600 md:justify-start" onClick={onLogout}><LogOut size={18} />Log out</button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 space-y-5 p-4 md:p-8">
        {error && <p role="alert" className="card !border-red-400 text-red-600">Cannot reach the database. {error}</p>}
        <h1 className="text-2xl font-extrabold">{tab}</h1>
        {ready && state.rooms.length === 0 && (
          <div className="card space-y-3">
            <p>The database has no rooms yet. Add sample rooms and gallery pictures, then edit them to match your PG.</p>
            <button className="btn-accent" disabled={busy} onClick={async () => { setBusy(true); await run(initialiseDefaults()); setBusy(false) }}>Initialize Default Rooms & Gallery</button>
          </div>
        )}
        {ready ? <Panel state={state} /> : !error && <p className="text-slate-500">Loading records…</p>}
      </main>
    </div>
  )
}
