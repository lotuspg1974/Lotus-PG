import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import {
  Phone, Download, Lock, Menu, MessageCircle, BedDouble, MapPin, Mail, Wifi, Droplets, Zap, Cctv,
  Sparkles, WashingMachine, Bath, Bike, Gauge, DoorClosed, Check, Megaphone, ExternalLink,
} from 'lucide-react'
import { rupees, summarise, typeName } from '../utils/storage'
import { openLink } from '../utils/app'
import { Brand, ThemeToggle, Modal, Field, Badge } from './ui'

const links = [['Rooms & Pricing', 'rooms'], ['Amenities', 'amenities'], ['Photo Gallery', 'gallery'], ['Location', 'location'], ['Download App', 'app']]
const amenities = [
  [DoorClosed, 'Independent Rooms', 'Full privacy and freedom'],
  [Wifi, 'High-Speed Wi-Fi', 'Work-from-PG friendly'],
  [Droplets, 'RO Drinking Water', 'Clean water on tap'],
  [Zap, 'Common Study Room', 'With emergency power backup'],
  [Cctv, 'CCTV & Secure Entry', 'Monitored premises'],
  [Sparkles, 'Daily Housekeeping', 'Clean rooms and common areas'],
  [WashingMachine, 'Laundry Access', 'Washing machine available'],
  [Bath, 'Attached Washrooms', 'With your room'],
  [Bike, 'Two-Wheeler Parking', 'Park on the premises'],
  [Gauge, 'Sub-Metered Electricity', 'Transparent per-unit billing'],
]
const features = ['Attached washroom', 'Balcony / ventilation', 'Personal almirah']

const digits = (phone) => phone.replace(/\D/g, '')
const wa = (phone, text) => `https://wa.me/${digits(phone)}?text=${encodeURIComponent(text)}`
const Heading = ({ title, sub }) => (
  <div className="mb-8 text-center">
    <h2 className="text-2xl font-extrabold sm:text-3xl">{title}</h2>
    {sub && <p className="mt-2 text-slate-500">{sub}</p>}
  </div>
)

function VisitModal({ phone, initialType, onClose }) {
  const [form, setForm] = useState({ name: '', type: initialType, date: '', note: '' })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const message = [
    'Hello Pradeep ji, I would like to visit Lotus PG.',
    `Name: ${form.name}`, `Room preference: ${form.type}`,
    form.date && `Preferred visit date: ${form.date}`, form.note && `Note: ${form.note}`,
  ].filter(Boolean).join('\n')
  return (
    <Modal title="Schedule Visit / Inquiry" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); openLink(wa(phone, message)); onClose() }}>
        <Field label="Your name"><input className="input" required value={form.name} onChange={set('name')} /></Field>
        <Field label="Room preference">
          <select className="input" value={form.type} onChange={set('type')}>
            {['Single Seater', '2-Seater', '3-Seater', 'Not sure'].map((o) => <option key={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Preferred visit date"><input className="input" type="date" value={form.date} onChange={set('date')} /></Field>
        <Field label="Anything else?"><textarea className="input" rows="2" value={form.note} onChange={set('note')} /></Field>
        <button className="btn-primary w-full"><MessageCircle size={16} />Send on WhatsApp</button>
      </form>
    </Modal>
  )
}

function AppModal({ available, url, qr, onClose }) {
  return (
    <Modal title="Lotus PG Android App" onClose={onClose}>
      {available ? (
        <a className="btn-accent w-full" href={url} download><Download size={16} />Download Android APK</a>
      ) : <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900">The app is coming soon. Please check back.</p>}
      <h4 className="mt-4 font-semibold">Install steps</h4>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
        <li>Download the APK on your Android phone.</li>
        <li>Open the file from your notifications or the Downloads folder.</li>
        <li>If Android blocks it, tap <b>Settings</b> and turn on <b>Install unknown apps</b> (“Unknown Sources” on older phones) for your browser.</li>
        <li>Go back, tap <b>Install</b>, then open the app.</li>
        <li>Turn the unknown-apps permission off again.</li>
      </ol>
      {available && qr && <img src={qr} alt="QR code to download the app" className="mx-auto mt-4 h-40 w-40 rounded-lg bg-white p-2" />}
    </Modal>
  )
}

export default function LandingPage({ state, ownerPhoto, ready, theme, onAdmin }) {
  const { details, gallery } = state
  const known = ready && state.rooms.length > 0
  // Show only the room types the PG has, or all three until rooms are loaded.
  const availability = summarise(state).filter((a) => !known || a.rooms > 0)
  const [menu, setMenu] = useState(false)
  const [visit, setVisit] = useState(null)
  const [appOpen, setAppOpen] = useState(false)
  const [photo, setPhoto] = useState(null)
  const [filter, setFilter] = useState('All')
  const [apk, setApk] = useState(false)
  const [qr, setQr] = useState('')
  const vacant = availability.reduce((sum, a) => sum + a.vacant, 0)
  const tel = `tel:+${digits(details.phone)}`

  useEffect(() => {
    const url = new URL(details.apkUrl, window.location.href)
    const sameSite = url.origin === window.location.origin
    setApk(!sameSite)
    if (sameSite) {
      fetch(url, { method: 'HEAD' })
        .then((r) => setApk(r.ok && !(r.headers.get('content-type') || '').includes('text/html')))
        .catch(() => {})
    }
    QRCode.toDataURL(url.href, { margin: 1, width: 320 }).then(setQr).catch(() => {})
  }, [details.apkUrl])

  const scrollTo = (id) => { setMenu(false); document.getElementById(id)?.scrollIntoView() }
  const nav = links.map(([label, id]) => (
    <button key={id} className="cursor-pointer whitespace-nowrap text-left text-sm font-medium hover:text-emerald-600" onClick={() => scrollTo(id)}>{label}</button>
  ))
  const shown = gallery.filter((g) => filter === 'All' || g.category === filter)

  return (
    <>
      {details.notice && (
        <div className="flex items-center justify-center gap-2 bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-950">
          <Megaphone size={16} className="shrink-0" />{details.notice}
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <button onClick={() => window.scrollTo(0, 0)} className="cursor-pointer"><Brand /></button>
          <nav className="hidden gap-5 xl:flex">{nav}</nav>
          <div className="flex items-center gap-2">
            <a className="btn-primary hidden sm:inline-flex" href={tel}><Phone size={16} />Call Now</a>
            <button className="btn-accent hidden md:inline-flex" onClick={() => setAppOpen(true)}><Download size={16} />Download App</button>
            <button className="btn-outline hidden md:inline-flex" onClick={onAdmin}><Lock size={16} />Admin Login</button>
            <ThemeToggle {...theme} />
            <button className="btn-outline !p-2 xl:hidden" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}><Menu size={18} /></button>
          </div>
        </div>
        {menu && (
          <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 xl:hidden dark:border-slate-800">
            {nav}
            <a className="btn-primary" href={tel}><Phone size={16} />Call Now</a>
            <button className="btn-accent" onClick={() => { setMenu(false); setAppOpen(true) }}><Download size={16} />Download App</button>
            <button className="btn-outline" onClick={onAdmin}><Lock size={16} />Admin Login</button>
          </div>
        )}
      </header>

      <main>
        <section className="relative overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-700 px-4 py-12 text-white sm:py-24">
          <div aria-hidden="true" className="hero-grid absolute inset-0" />
          <div className="relative mx-auto max-w-4xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold">
              <span className={`h-2.5 w-2.5 rounded-full ${known && vacant ? 'bg-lime-400' : 'bg-amber-400'}`} />
              {!known ? 'Call us for current availability' : vacant ? `${vacant} ${vacant === 1 ? 'Bed' : 'Beds'} Available Now` : 'Fully occupied. Ask about the waiting list'}
            </span>
            <h1 className="mt-5 text-2xl min-[400px]:text-3xl font-extrabold leading-tight sm:text-5xl">{details.headline}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-emerald-100">For students and IT / corporate professionals. Close to IT parks, corporate offices, and the Noida Electronic City and Sector 62 Metro stations.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <a className="btn-accent !px-6 !py-3" target="_blank" rel="noopener noreferrer" href={wa(details.phone, 'Hello, I would like to book a visit to Lotus PG.')}><MessageCircle size={18} />Book a Visit / WhatsApp Now</a>
              <button className="btn !px-6 !py-3 bg-white text-emerald-900" onClick={() => scrollTo('rooms')}><BedDouble size={18} />Explore Rooms</button>
            </div>
          </div>
        </section>

        <section id="rooms" className="mx-auto max-w-5xl px-4 py-16">
          <Heading title="Rooms & Pricing" sub={`Independent rooms with a common study room. Food is not provided. ${details.rentNote}`} />
          <div className={`grid gap-6 ${availability.length === 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2'}`}>
            {availability.map((a) => (
              <article key={a.type} className="card flex flex-col">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold">{typeName(a.type)} Independent Room</h3>
                  {known && <Badge tone={a.vacant ? 'green' : 'red'}>{a.vacant ? `${a.vacant} vacant` : 'Full'}</Badge>}
                </div>
                <p className="mt-3 text-3xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  {details[`rent${a.type}`] || a.rent
                    ? <>{details[`rent${a.type}`] ? rupees(details[`rent${a.type}`]) : a.maxRent > a.rent ? `${rupees(a.rent)} – ${rupees(a.maxRent)}` : rupees(a.rent)}<span className="text-sm font-medium text-slate-500"> / bed / month</span></>
                    : 'Ask for rent'}
                </p>
                <p className="mt-1 text-sm text-slate-500">Security deposit: {rupees(details[`deposit${a.type}`])}</p>
                <ul className="my-4 grid gap-2 text-sm sm:grid-cols-2">
                  {features.map((f) => <li key={f} className="flex items-center gap-2"><Check size={16} className="text-emerald-600" />{f}</li>)}
                </ul>
                <button className="btn-primary mt-auto" onClick={() => setVisit(typeName(a.type))}>Schedule Visit / Inquiry</button>
              </article>
            ))}
          </div>
        </section>

        <section id="amenities" className="bg-white px-4 py-16 dark:bg-slate-900/50">
          <Heading title="Amenities" />
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {amenities.map(([Icon, title, text]) => (
              <div key={title} className="card text-center">
                <Icon className="mx-auto text-emerald-600" size={28} />
                <h3 className="mt-3 text-sm font-bold">{title}</h3>
                <p className="mt-1 text-xs text-slate-500">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {details.guidelines?.trim() && (
          <section id="rules" className="mx-auto max-w-3xl px-4 py-16">
            <Heading title="Rules & Guidelines" sub="Please read before booking." />
            <ul className="card list-disc space-y-2 !pl-9">
              {details.guidelines.split('\n').filter((line) => line.trim()).map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          </section>
        )}

        <section id="gallery" className="mx-auto max-w-6xl px-4 py-16">
          <Heading title="Photo Gallery" />
          <div className="mb-6 flex flex-wrap justify-center gap-2">
            {['All', 'Rooms', 'Exterior', 'Amenities'].map((c) => (
              <button key={c} className={filter === c ? 'btn-primary' : 'btn-outline'} onClick={() => setFilter(c)}>{c}</button>
            ))}
          </div>
          {shown.length === 0 && <p className="text-center text-slate-500">No photos in this category yet.</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((g) => (
              <button key={g.id} className="card cursor-pointer overflow-hidden !p-0 text-left" onClick={() => setPhoto(g)}>
                <img src={g.url} alt={g.title} loading="lazy" className="aspect-[10/7] w-full object-cover" />
                <span className="block p-3 text-sm font-semibold">{g.title}</span>
              </button>
            ))}
          </div>
        </section>

        {ownerPhoto && (
          <section className="px-4 pb-16">
            <div className="card mx-auto flex max-w-xl flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
              <img src={ownerPhoto} alt={details.owner} className="h-36 w-36 shrink-0 rounded-full object-cover" />
              <div>
                <h2 className="text-xl font-extrabold">{details.owner}</h2>
                <p className="text-sm text-slate-500">Owner, {details.name}</p>
                <a className="btn-primary mt-3" href={tel}><Phone size={16} />Call {details.owner.split(' ')[0]}</a>
              </div>
            </div>
          </section>
        )}

        <section id="app" className="px-4 pb-16">
          <div className="mx-auto flex max-w-5xl flex-col items-center gap-8 rounded-3xl bg-gradient-to-r from-pink-700 to-rose-600 p-8 text-white md:flex-row">
            <div className="flex-1">
              <h2 className="text-2xl font-extrabold">Download the Lotus PG Android App</h2>
              <ul className="mt-4 space-y-2 text-sm">
                {['Sign up and get your profile verified', 'Check monthly rent and electricity dues', 'View sub-meter readings', 'Download your paid receipts']
                  .map((h) => <li key={h} className="flex items-center gap-2"><Check size={16} />{h}</li>)}
              </ul>
              <button className="btn mt-6 bg-white text-pink-700" onClick={() => setAppOpen(true)}><Download size={16} />{apk ? 'Get the app' : 'App coming soon'}</button>
            </div>
            <figure className="text-center">
              <div className="grid h-44 w-44 place-items-center rounded-2xl bg-white p-2">
                {apk && qr ? <img src={qr} alt="QR code to download the app" /> : <span className="text-sm font-semibold text-slate-500">QR code appears when the app is uploaded</span>}
              </div>
              <figcaption className="mt-2 text-xs">Scan with your phone</figcaption>
            </figure>
          </div>
        </section>
      </main>

      <footer id="location" className="bg-emerald-950 px-4 py-12 text-emerald-50">
        <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-2">
          <div className="space-y-3 text-sm">
            <h2 className="text-2xl font-extrabold">Location & Contact</h2>
            <p>{details.name} by {details.owner}</p>
            <p className="flex gap-2"><MapPin size={18} className="shrink-0" />{details.address}</p>
            <p>Plus Code: {details.plusCode}</p>
            <a className="flex items-center gap-2 underline" href={details.mapsUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} />Open in Google Maps</a>
            <a className="flex items-center gap-2" href={tel}><Phone size={18} />0{digits(details.phone).slice(-10)}</a>
            <a className="flex items-center gap-2" href={wa(details.phone, 'Hello, I have a question about Lotus PG.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp {details.phone}</a>
            <a className="flex items-center gap-2 break-all" href={`mailto:${details.email}`}><Mail size={18} className="shrink-0" />{details.email}</a>
          </div>
          <iframe title="Map showing Lotus PG" loading="lazy" className="h-72 w-full rounded-2xl border-0"
            src={`https://www.google.com/maps?q=${encodeURIComponent(details.plusCode)}&output=embed`} />
        </div>
        <p className="mt-10 text-center text-xs text-emerald-300">© {new Date().getFullYear()} Lotus PG by Pradeep Chaudhary</p>
      </footer>

      {visit && <VisitModal phone={details.phone} initialType={visit} onClose={() => setVisit(null)} />}
      {appOpen && <AppModal url={details.apkUrl} available={apk} qr={qr} onClose={() => setAppOpen(false)} />}
      {photo && <Modal title={photo.title} onClose={() => setPhoto(null)}><img src={photo.url} alt={photo.title} className="w-full rounded-lg" /></Modal>}
    </>
  )
}
