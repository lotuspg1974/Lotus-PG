import { useEffect } from 'react'
import { X, Moon, Sun } from 'lucide-react'

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-b-none sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold">{title}</h3>
          <button className="btn-outline !p-2" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const Field = ({ label, children }) => (
  <label className="block text-sm">
    <span className="mb-1 block font-medium text-slate-600 dark:text-slate-400">{label}</span>
    {children}
  </label>
)

export const Brand = () => (
  <span className="flex items-center gap-2 text-left">
    <img src="./logo.svg" alt="" className="h-10 w-10" />
    <span className="whitespace-nowrap leading-tight">
      <span className="block text-lg font-extrabold text-emerald-800 dark:text-emerald-400">Lotus PG</span>
      <span className="block text-xs italic text-slate-500">by Pradeep Chaudhary</span>
    </span>
  </span>
)

export const ThemeToggle = ({ dark, onToggle }) => (
  <button className="btn-outline !p-2" onClick={onToggle} aria-label={dark ? 'Use light mode' : 'Use dark mode'}>
    {dark ? <Sun size={18} /> : <Moon size={18} />}
  </button>
)

const tones = {
  green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  red: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
}
export const Badge = ({ tone = 'green', children }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>
)
