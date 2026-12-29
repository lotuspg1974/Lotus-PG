import { useState } from 'react'
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { ArrowLeft, Lock } from 'lucide-react'
import { auth, configured, ADMIN_EMAIL } from '../firebase'
import { Brand, Field } from './ui'

export default function AdminLogin({ onSuccess, onBack }) {
  const [email, setEmail] = useState(ADMIN_EMAIL)
  const [value, setValue] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setMessage('')
    setBusy(true)
    try {
      const { user } = await signInWithEmailAndPassword(auth, email.trim(), value)
      if (user.email !== ADMIN_EMAIL) {
        await signOut(auth)
        throw new Error('This account is not the admin.')
      }
      onSuccess()
    } catch (err) {
      setBusy(false)
      setMessage(err.code === 'auth/invalid-credential' ? 'Incorrect email or password.' : err.message)
    }
  }
  const reset = () => sendPasswordResetEmail(auth, ADMIN_EMAIL)
    .then(() => setMessage(`Reset email sent to ${ADMIN_EMAIL}. Check spam too.`))
    .catch((err) => setMessage(err.message))

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4">
        <Brand />
        <h1 className="flex items-center gap-2 text-xl font-bold"><Lock size={20} />Admin Login</h1>
        {!configured && <p role="alert" className="text-sm text-amber-600">Firebase is not set up yet. Add the VITE_FIREBASE_* secrets and redeploy (see README).</p>}
        <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></Field>
        <Field label="Password"><input className="input" type="password" required autoFocus value={value} onChange={(e) => setValue(e.target.value)} autoComplete="current-password" /></Field>
        {message && <p role="alert" className="text-sm font-medium">{message}</p>}
        <button className="btn-primary w-full" disabled={busy || !configured}>Sign in</button>
        <button type="button" className="btn-outline w-full" disabled={!configured} onClick={reset}>Send Password Reset Email</button>
        <button type="button" className="btn-outline w-full" onClick={onBack}><ArrowLeft size={16} />Back to website</button>
      </form>
    </main>
  )
}
