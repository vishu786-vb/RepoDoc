import { useEffect, useState, useMemo } from 'react'
import ReactMarkdown from 'react-markdown'
import {
  X, Trash2, Search, GitBranch, FileText, GitCommit, Rocket,
  ChevronDown, ChevronUp, Star, ExternalLink, Database, RefreshCw,
  LayoutDashboard, Calendar, Filter,
} from 'lucide-react'
import { userHeaders } from './userId'

// ─── helpers ──────────────────────────────────────────────────────────────────

const TYPE_META = {
  summary:        { label: 'README Summary',  icon: FileText,   color: 'text-blue-400',    badge: 'bg-blue-500/15 text-blue-300    border-blue-400/25' },
  'release-notes':{ label: 'Release Notes',   icon: Rocket,     color: 'text-emerald-400', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25' },
  'commit-summary':{ label: 'Commit Summary', icon: GitCommit,  color: 'text-violet-400',  badge: 'bg-violet-500/15 text-violet-300  border-violet-400/25' },
}

function typeMeta(type) {
  return TYPE_META[type] || TYPE_META.summary
}

function formatDate(str) {
  if (!str) return ''
  const d = new Date(str)
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function formatTime(str) {
  if (!str) return ''
  const d = new Date(str)
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

// Badge pill
function TypeBadge({ type }) {
  const m = typeMeta(type)
  const Icon = m.icon
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${m.badge}`}>
      <Icon size={10} /> {m.label}
    </span>
  )
}

// Markdown renderer — dark prose theme
function MD({ content }) {
  return (
    <div className="prose prose-repodoc max-w-none text-sm leading-6">
      <ReactMarkdown>{content || ''}</ReactMarkdown>
    </div>
  )
}

// Stat card
function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/[.07] bg-white/[.025] px-4 py-3">
      <span className={`rounded-lg border border-white/10 bg-white/5 p-2 ${color}`}>
        <Icon size={16} />
      </span>
      <div>
        <p className="text-[11px] text-slate-500">{label}</p>
        <p className="text-lg font-extrabold text-white leading-none">{value}</p>
      </div>
    </div>
  )
}

// ─── expanded record card ─────────────────────────────────────────────────────

function RecordCard({ item, onDelete, onLoad }) {
  const [expanded, setExpanded] = useState(false)
  const m = typeMeta(item.record_type)
  const Icon = m.icon

  const commitInfo = Array.isArray(item.commits) && item.commits.length > 0 ? item.commits[0] : null

  return (
    <div className="rounded-xl border border-white/[.07] bg-[#0b1424] transition hover:border-blue-400/20">
      {/* Card header */}
      <div className="flex items-start gap-3 p-4">
        <span className={`mt-0.5 rounded-lg border border-white/10 bg-white/5 p-2 ${m.color}`}>
          <Icon size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-bold text-white">
              {item.owner}/{item.repo_name}
            </span>
            <TypeBadge type={item.record_type} />
          </div>

          {/* Commit SHA snippet */}
          {item.record_type === 'commit-summary' && commitInfo?.sha && (
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
              {commitInfo.sha.slice(0, 7)}
              {commitInfo.author ? ` · ${commitInfo.author}` : ''}
            </p>
          )}

          {/* Overview or release-notes preview */}
          {item.record_type !== 'commit-summary' && (
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
              {item.overview || (item.content || '').replace(/[#*`]/g, '').slice(0, 140) || '—'}
            </p>
          )}

          {/* Feature chips */}
          {item.record_type === 'summary' && Array.isArray(item.features) && item.features.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {item.features.slice(0, 4).map((f, i) => (
                <span key={i} className="rounded-full border border-blue-400/15 bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-300">
                  {f.length > 32 ? f.slice(0, 32) + '…' : f}
                </span>
              ))}
              {item.features.length > 4 && (
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-500">
                  +{item.features.length - 4} more
                </span>
              )}
            </div>
          )}

          {/* Prerequisite chips */}
          {item.record_type === 'summary' && Array.isArray(item.prerequisites) && item.prerequisites.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.prerequisites.slice(0, 3).map((p, i) => (
                <span key={i} className="rounded-full border border-slate-500/20 bg-slate-500/10 px-2 py-0.5 text-[10px] text-slate-400">
                  {p.length > 28 ? p.slice(0, 28) + '…' : p}
                </span>
              ))}
            </div>
          )}

          <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-600">
            <span className="flex items-center gap-1"><Calendar size={10} />{formatDate(item.created_at)}</span>
            <span>{formatTime(item.created_at)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onLoad}
            title="Load into generator"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-300"
          >
            <ExternalLink size={14} />
          </button>
          <button
            onClick={() => setExpanded(v => !v)}
            title={expanded ? 'Collapse' : 'Expand'}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-slate-200"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <button
            onClick={onDelete}
            title="Delete"
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-red-500/10 hover:text-red-400"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Expanded markdown content */}
      {expanded && (
        <div className="border-t border-white/[.06] px-4 pb-5 pt-4">
          <div className="max-h-[460px] overflow-auto rounded-lg border border-white/[.07] bg-[#060f1f] px-5 py-4">
            <MD content={item.content} />
          </div>

          {/* Commit file list */}
          {item.record_type === 'commit-summary' && commitInfo?.files?.length > 0 && (
            <div className="mt-3">
              <p className="mb-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {commitInfo.files.length} file{commitInfo.files.length !== 1 ? 's' : ''} changed
              </p>
              <ul className="space-y-1">
                {commitInfo.files.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
                    <span className={`inline-block w-14 rounded px-1.5 py-0.5 text-center text-[10px] font-bold ${
                      f.status === 'added'   ? 'bg-emerald-500/15 text-emerald-400' :
                      f.status === 'removed' ? 'bg-red-500/15 text-red-400'         :
                                              'bg-blue-500/15 text-blue-400'
                    }`}>{f.status}</span>
                    <span className="truncate">{f.filename}</span>
                    <span className="ml-auto shrink-0 text-slate-600">+{f.additions ?? 0}/-{f.deletions ?? 0}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Prerequisites list (summary only) */}
          {item.record_type === 'summary' && Array.isArray(item.prerequisites) && item.prerequisites.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Prerequisites</p>
              <ul className="flex flex-wrap gap-1.5">
                {item.prerequisites.map((p, i) => (
                  <li key={i} className="rounded-full border border-slate-500/20 bg-slate-500/10 px-2.5 py-1 text-[11px] text-slate-300">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── grouped repo section ─────────────────────────────────────────────────────

function RepoGroup({ repoKey, records, onDelete, onLoad }) {
  const [collapsed, setCollapsed] = useState(false)
  const sample = records[0]

  return (
    <div className="rounded-2xl border border-white/[.07] bg-[#0c1527]/60 p-4">
      {/* Group header */}
      <button
        onClick={() => setCollapsed(v => !v)}
        className="flex w-full items-center gap-3 text-left"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-400/20 bg-blue-500/10 text-blue-400">
          <GitBranch size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-white">{repoKey}</p>
          <p className="text-[11px] text-slate-500">{records.length} record{records.length !== 1 ? 's' : ''}</p>
        </div>
        <a
          href={sample?.repo_url}
          target="_blank"
          rel="noreferrer"
          onClick={e => e.stopPropagation()}
          className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:text-blue-300"
          title="Open on GitHub"
        >
          <ExternalLink size={14} />
        </a>
        <span className="shrink-0 text-slate-500">
          {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </span>
      </button>

      {!collapsed && (
        <div className="mt-3 space-y-3">
          {records.map(item => (
            <RecordCard
              key={item.id}
              item={item}
              onDelete={() => onDelete(item.id)}
              onLoad={() => onLoad(item)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ─── main Dashboard ───────────────────────────────────────────────────────────

export default function Dashboard({ apiBase, onClose, onLoad }) {
  const [items, setItems]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sortBy, setSortBy]     = useState('newest')

  async function fetchRecords() {
    setLoading(true)
    try {
      const r = await fetch(`${apiBase}/api/summaries`, { headers: userHeaders() })
      if (!r.ok) throw new Error('fetch failed')
      const data = await r.json()
      setItems(Array.isArray(data.data) ? data.data : [])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchRecords() }, [])

  async function handleDelete(id) {
    try {
      const r = await fetch(`${apiBase}/api/summaries/${id}`, { method: 'DELETE', headers: userHeaders() })
      if (r.ok) setItems(prev => prev.filter(i => i.id !== id))
    } catch {}
  }

  // ── derived data ────────────────────────────────────────────────────────────

  const stats = useMemo(() => ({
    total:   items.length,
    summary: items.filter(i => i.record_type === 'summary').length,
    release: items.filter(i => i.record_type === 'release-notes').length,
    commit:  items.filter(i => i.record_type === 'commit-summary').length,
    repos:   new Set(items.map(i => `${i.owner}/${i.repo_name}`)).size,
  }), [items])

  const filtered = useMemo(() => {
    let list = [...items]

    if (typeFilter !== 'all') list = list.filter(i => i.record_type === typeFilter)

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(i =>
        `${i.owner}/${i.repo_name}`.toLowerCase().includes(q) ||
        (i.overview || '').toLowerCase().includes(q)
      )
    }

    if (sortBy === 'newest') list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    if (sortBy === 'oldest') list.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    if (sortBy === 'repo')   list.sort((a, b) => `${a.owner}/${a.repo_name}`.localeCompare(`${b.owner}/${b.repo_name}`))

    return list
  }, [items, typeFilter, search, sortBy])

  // Group by repo
  const grouped = useMemo(() => {
    const map = new Map()
    for (const item of filtered) {
      const key = `${item.owner}/${item.repo_name}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(item)
    }
    return [...map.entries()]
  }, [filtered])

  // ── render ──────────────────────────────────────────────────────────────────

  return (
    // Overlay
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative ml-auto flex h-full w-full max-w-3xl flex-col bg-[#060e1c] shadow-[-8px_0_60px_rgba(0,0,0,.5)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[.07] px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="rounded-xl border border-blue-400/20 bg-blue-500/10 p-2 text-blue-400">
              <LayoutDashboard size={18} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-white">Your Dashboard</h2>
              <p className="text-[11px] text-slate-500">Previously searched &amp; saved repositories</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchRecords}
              title="Refresh"
              className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:border-blue-400/30 hover:text-blue-300"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              onClick={onClose}
              className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:border-red-400/30 hover:text-red-300"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="shrink-0 grid grid-cols-2 gap-2 border-b border-white/[.07] px-6 py-4 sm:grid-cols-4">
          <StatCard icon={Database}    label="Total Records" value={stats.total}   color="text-blue-400" />
          <StatCard icon={GitBranch}   label="Repositories"  value={stats.repos}   color="text-cyan-400" />
          <StatCard icon={FileText}    label="Summaries"     value={stats.summary} color="text-blue-300" />
          <StatCard icon={Rocket}      label="Release Notes" value={stats.release} color="text-emerald-400" />
        </div>

        {/* Controls */}
        <div className="shrink-0 flex flex-wrap items-center gap-2 border-b border-white/[.07] px-6 py-3">
          {/* Search */}
          <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-white/[.07] bg-white/[.025] px-3 py-2">
            <Search size={13} className="shrink-0 text-slate-500" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search repositories…"
              className="w-full bg-transparent text-xs text-white outline-none placeholder:text-slate-600"
            />
          </div>

          {/* Type filter */}
          <div className="flex items-center gap-1">
            <Filter size={12} className="text-slate-500" />
            {[
              { value: 'all',            label: 'All' },
              { value: 'summary',        label: 'Summaries' },
              { value: 'release-notes',  label: 'Releases' },
              { value: 'commit-summary', label: 'Commits' },
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setTypeFilter(opt.value)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  typeFilter === opt.value
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            className="rounded-lg border border-white/[.07] bg-white/[.025] px-3 py-2 text-xs text-slate-300 outline-none"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="repo">By repository</option>
          </select>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading ? (
            <div className="flex h-40 items-center justify-center gap-2 text-sm text-slate-500">
              <RefreshCw size={16} className="animate-spin" /> Loading records…
            </div>
          ) : grouped.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-slate-500">
              <Database size={28} className="opacity-30" />
              <p className="text-sm">
                {items.length === 0
                  ? 'No saved records yet. Generate a summary to get started.'
                  : 'No records match your search.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {grouped.map(([repoKey, records]) => (
                <RepoGroup
                  key={repoKey}
                  repoKey={repoKey}
                  records={records}
                  onDelete={handleDelete}
                  onLoad={item => { onLoad(item); onClose() }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/[.07] px-6 py-3 text-[11px] text-slate-600">
          {filtered.length} record{filtered.length !== 1 ? 's' : ''} shown
          {typeFilter !== 'all' || search ? ` · filtered from ${items.length} total` : ''}
        </div>
      </div>
    </div>
  )
}
