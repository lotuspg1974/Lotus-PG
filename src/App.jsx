import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import LandingPage from './components/LandingPage'
import AdminLogin from './components/AdminLogin'
import AdminDashboard from './admin/AdminDashboard'
import { auth, ADMIN_EMAIL } from './firebase'
import { useLiveData } from './data/db'

const prefersDark = () => {
  const saved = localStorage.getItem('lotus-theme') // only the light/dark choice is kept in the browser
  return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
}

export default function App() {
  // The Android app opens the site with #admin to go straight to the login.
  const [view, setView] = useState(() => (window.location.hash === '#admin' ? 'login' : 'landing')) // 'landing' | 'login' | 'dashboard'
  const [isAdmin, setAdmin] = useState(false)
  const [dark, setDark] = useState(prefersDark)
  const { state, publicReady, adminReady, error, ownerPhoto, mailUrl, cleanupDays, profiles, statements } = useLiveData(isAdmin)

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, (user) => setAdmin(user?.email === ADMIN_EMAIL))
  }, [])
  useEffect(() => { document.documentElement.classList.toggle('dark', dark) }, [dark])
  useEffect(() => { window.scrollTo(0, 0) }, [view])

  const toggleTheme = () => {
    localStorage.setItem('lotus-theme', dark ? 'light' : 'dark')
    setDark(!dark)
  }
  const theme = { dark, onToggle: toggleTheme }

  if (view !== 'landing') {
    if (!isAdmin) return <AdminLogin onBack={() => setView('landing')} onSuccess={() => setView('dashboard')} />
    return (
      <AdminDashboard state={state} ready={adminReady} error={error} ownerPhoto={ownerPhoto} mailUrl={mailUrl} cleanupDays={cleanupDays} profiles={profiles} statements={statements} theme={theme}
        onView={() => setView('landing')} onLogout={() => { setView('landing'); signOut(auth) }} />
    )
  }
  return <LandingPage state={state} ownerPhoto={ownerPhoto} ready={publicReady} theme={theme} onAdmin={() => setView('login')} />
}
