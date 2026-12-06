import { useEffect, useRef, useState } from 'react'
import { getUserId } from './userId'
import {
  User, Copy, Check, RefreshCw, LayoutDashboard,
  ShieldCheck, AlertTriangle, X,
} from 'lucide-react'

const STORAGE_KEY = 'repodoc_uid'

/**
 * Anonymous "My Identity" popover.
 *
 * Shows the current browser UUID, record count, quick links to the
 * dashboard, and a "Reset Identity" action that generates a fresh UUID
 * (equivalent to signing out — the old records are no longer visible).
 */
export default function IdentityPopover({ savedCount, onOpenDashboard }) {
  const [open, setOpen]           = useState(false)
  const [uid, setUid]             = useState('')
  const [copied, setCopied]       = useState(false)
  const [resetting, setResetting] = useState(false)
  const [justReset, setJustReset] = useState(false)
  const ref = useRef(null)

  // Always read the current uid when popover opens
  useEffect(() => {
    if (open) setUid(getUserId())
  }, [open])

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    function handler(e) { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open])

  function copyId() {
    navigator.clipboard?.writeText(uid)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function resetIdentity() {
    setResetting(true)
    setTimeout(() => {
      try { localStorage.removeItem(STORAGE_KEY) } catch {}
      const newId = window.crypto?.randomUUID
        ? window.crypto.randomUUID()
        : `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      try { localStorage.setItem(STORAGE_KEY, newId) } catch {}
      setUid(newId)
      setResetting(false)
      setJustReset(true)
      setTimeout(() => setJustReset(false), 3000)
      // Reload the page so the app picks up the new id on all fetches
      window.location.reload()
    }, 600)
  }

  // Short display: first 8 chars … last 4 chars
  const shortId = uid ? `${uid.slice(0, 8)}…${uid.slice(-4)}` : '—'

  return (
    <div ref={ref} className="relative">
      {/* Trigger button */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition ${
          open
            ? 'border-blue-500/60 bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,.4)]'
            : 'border-blue-500/40 bg-gradient-to-r from-[#1a3a8f] to-[#1e53c8] text-white shadow-[0_4px_18px_rgba(37,99,235,.25)] hover:shadow-[0_6px_24px_rgba(37,99,235,.4)]'
        }`}
      >
        <User size={15} />
        My Identity
      </button>

      {/* Popover panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Your identity panel"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-80 rounded-2xl border border-white/[.1] bg-[#0c1527] shadow-[0_24px_80px_rgba(0,0,0,.55)] ring-1 ring-blue-500/10"
        >
          {/* Arrow pointer */}
          <div className="absolute -top-[7px] right-6 h-3.5 w-3.5 rotate-45 rounded-sm border-l border-t border-white/[.1] bg-[#0c1527]" />

          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-400/25 bg-blue-500/10 text-blue-400">
                <User size={15} />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Your Identity</p>
                <p className="text-[11px] text-slate-500">Anonymous browser session</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-500 transition hover:bg-white/5 hover:text-slate-300"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>

          {/* Body */}
          <div className="px-5 py-4 space-y-4">

            {/* UID row */}
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Browser ID
              </p>
              <div className="flex items-center gap-2 rounded-xl border border-white/[.07] bg-[#060f1f] px-3 py-2.5">
                <span className="flex-1 font-mono text-[12px] text-blue-200 select-all">
                  {shortId}
                </span>
                <button
                  onClick={copyId}
                  title="Copy full ID"
                  className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-300"
                >
                  {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] leading-4 text-slate-600">
                Stored in your browser's localStorage. Each device gets its own ID.
              </p>
            </div>

            {/* Stats row */}
            <div className="flex items-center gap-3">
              <div className="flex-1 rounded-xl border border-white/[.07] bg-white/[.025] px-3 py-2.5 text-center">
                <p className="text-xl font-extrabold text-white leading-none">{savedCount}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">saved records</p>
              </div>
              <div className="flex-1 rounded-xl border border-white/[.07] bg-white/[.025] px-3 py-2.5 text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <ShieldCheck size={13} className="text-emerald-400" />
                  <p className="text-sm font-bold text-emerald-300">Private</p>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">only you see this</p>
              </div>
            </div>

            {/* Reset warning (shown after reset) */}
            {justReset && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2.5">
                <Check size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                <p className="text-xs text-emerald-300">
                  New identity created. Your previous records are no longer visible from this browser.
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => { setOpen(false); onOpenDashboard() }}
                className="blue-button flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
              >
                <LayoutDashboard size={15} />
                Open Dashboard
              </button>

              <button
                onClick={resetIdentity}
                disabled={resetting}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-400/20 bg-red-500/5 px-4 py-2.5 text-sm font-semibold text-red-400 transition hover:border-red-400/40 hover:bg-red-500/10 disabled:opacity-50"
              >
                {resetting
                  ? <><RefreshCw size={14} className="animate-spin" /> Resetting…</>
                  : <><AlertTriangle size={14} /> Reset Identity</>
                }
              </button>
            </div>

            {/* Reset explanation */}
            <p className="text-[11px] leading-4 text-slate-600">
              Resetting generates a new ID and hides all existing records from this browser. The records stay in the database but are no longer accessible without the original ID.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
