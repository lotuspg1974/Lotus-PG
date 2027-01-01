import { useEffect, useRef, useState } from 'react'
import { deleteTenants } from '../data/db'
import { deletionDate, recordedDue, today } from '../utils/storage'
import { BadgeCheck, LayoutDashboard, BedDouble, Users, ReceiptIndianRupee, Settings, LogOut, Globe } from 'lucide-react'
import { Brand, ThemeToggle } from '../components/ui'
import Overview from './Overview'
import Rooms from './Rooms'
import Tenants from './Tenants'
import Billing from './Billing'
import SettingsPanel from './Settings'
import Profiles, { needsReview } from './Profiles'
import Notify from './Notify'
import { syncStatements } from '../data/portal'

const tabs = [
  ['Overview', LayoutDashboard, Overview], ['Rooms', BedDouble, Rooms], ['Tenants', Users, Tenants],
  ['Billing', ReceiptIndianRupee, Billing], ['Verify', BadgeCheck, Profiles], ['Notify', BadgeCheck, Notify], ['Settings', Settings, SettingsPanel],
]

export default function AdminDashboard({ state, ready, error, mailUrl, ownerPhoto, cleanupDays, profiles, statements, theme, onView, onLogout }) {
  const [tab, setTab] = useState('Overview')
  const cleaning = useRef(false)
  const [cleaned, setCleaned] = useState('')
  // There is no free server timer, so old records are cleared while the admin panel is open.
  useEffect(() => {
    if (!ready || !cleanupDays || cleaning.current) return
    const old = state.tenants.filter((t) => t.status === 'Checked-Out' && t.checkOut && deletionDate(t, cleanupDays) <= today() && !recordedDue(state, t.id))
    if (!old.length) return
    cleaning.current = true
    deleteTenants(old.map((t) => t.id), state)
      .then(() => { setCleaned(`Automatically deleted past residents: ${old.map((t) => t.name).join(', ')}.`); cleaning.current = false })
      .catch((err) => setCleaned(`Automatic deletion failed: ${err.message}`))
  }, [ready, cleanupDays, state])
  const syncing = useRef(false)
  useEffect(() => {
    if (!ready || !profiles || !statements || syncing.current) return
    syncing.current = true
    syncStatements(state, profiles, statements)
      .catch((err) => setCleaned(`Resident app data not updated: ${err.message}`))
      .finally(() => { syncing.current = false })
  }, [ready, state, profiles, statements])
  const pending = profiles?.filter((p) => needsReview(state, p)).length
  const Panel = tabs.find(([name]) => name === tab)[2]
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-slate-200 bg-white p-3 md:sticky md:top-0 md:h-screen md:w-56 md:border-r md:border-b-0 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2"><Brand /><ThemeToggle {...theme} /></div>
        <nav className="mt-3 grid grid-cols-4 gap-1 md:flex md:flex-col">
          {tabs.map(([name, Icon]) => (
            <button key={name} onClick={() => setTab(name)} aria-current={tab === name ? 'page' : undefined}
              className={`btn flex-col !gap-1 !rounded-xl !px-1 !text-xs md:flex-row md:!gap-2 md:!rounded-full md:!text-sm md:justify-start md:!px-4 ${tab === name ? 'bg-emerald-700 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
              <Icon size={18} />{name}{name === 'Verify' && pending > 0 && ` (${pending})`}
            </button>
          ))}
          <button className="btn flex-col !gap-1 !rounded-xl !px-1 !text-xs md:flex-row md:!gap-2 md:!rounded-full md:!text-sm md:mt-4 md:justify-start md:!px-4" onClick={onView}><Globe size={18} />View website</button>
          <button className="btn flex-col !gap-1 !rounded-xl !px-1 !text-xs md:flex-row md:!gap-2 md:!rounded-full md:!text-sm text-red-600 md:justify-start md:!px-4" onClick={onLogout}><LogOut size={18} />Log out</button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 space-y-5 p-3 sm:p-4 md:p-8">
        {error && <p role="alert" className="card !border-red-400 text-red-600">Cannot reach the database. {error}</p>}
        <h1 className="text-2xl font-extrabold">{tab}</h1>
        {cleaned && <p role="status" className="card text-sm font-medium">{cleaned}</p>}
        {ready ? <Panel state={state} mailUrl={mailUrl} ownerPhoto={ownerPhoto} cleanupDays={cleanupDays} profiles={profiles} /> : !error && <p className="text-slate-500">Loading records…</p>}
      </main>
    </div>
  )
}
