import { useQuery } from '@tanstack/react-query'
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { api } from '../api'
import { plural } from '../lib/format'
import { useCompact, usePhone } from '../lib/narrow'
import { isSearchShortcut, searchShortcut } from '../lib/shortcut'
import type { SearchResult, SearchResults } from '../types'
import { CrossIcon, SearchIcon } from './Icons'
import '../styles/search.css'

// Shorter than the label, to leave room for the shortcut. Below 1440 px the top bar has room only for the short one.
const PLACEHOLDER = 'Search all records'
const SHORT_PLACEHOLDER = 'Search'
// Long enough that a word typed at a normal speed is one search.
const WAIT_MS = 200

/** A group of results that an area gives the search box. Its kind names the group in the reply from /api/search,
 *  and is the start of each result's address, such as /deals/12. */
export interface SearchGroup<T extends SearchResult = SearchResult> {
  kind: string
  label: string
  /** What a result shows: its name, and anything that tells apart records with the same name. */
  content(result: T): ReactNode
}

interface Option {
  /** The address of the record's page, which also names the option. */
  path: string
  content: ReactNode
}

const optionId = (path: string) => `search-${path}`

/** The text once typing has paused. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), WAIT_MS)
    return () => clearTimeout(timer)
  }, [text])
  return settled
}

/** The next option for an arrow key. Past either end, the highlight goes round to the other one. */
function nextHighlight(from: number, down: boolean, count: number): number {
  if (from === -1) return down ? 0 : count - 1
  return (from + (down ? 1 : -1) + count) % count
}

/** What the panel says when it has no results to show, or null. */
function searchNote(words: string, waiting: boolean, failed: boolean, found: number): string | null {
  if (waiting) return 'Searching...'
  if (failed) return 'Could not search. Try again.'
  return found === 0 ? `Nothing matches "${words}".` : null
}

interface Group {
  label: string
  total: number
  options: Option[]
}

function toGroups(searchGroups: SearchGroup[], data: SearchResults | undefined): Group[] {
  if (!data) return []
  return searchGroups
    .filter(({ kind }) => data[kind])
    .map(({ kind, label, content }) => ({
      label,
      total: data[kind].total,
      options: data[kind].results.map((r) => ({ path: `/${kind}/${r.id}`, content: content(r) })),
    }))
    .filter((g) => g.options.length > 0)
}

/** "Search organizations, contacts and deals", from the labels of the groups. */
export function boxLabel(searchGroups: SearchGroup[]): string {
  const names = searchGroups.map((g) => g.label.toLowerCase())
  const last = names.pop()
  return `Search ${names.length > 0 ? `${names.join(', ')} and ${last}` : last}`
}

/** Finds any record by part of its name, in the groups the areas give it. Focus stays in the box; the arrow keys
 *  move a highlight. On a phone, a button opens the box across the header. */
export default function SearchBox({ groups: searchGroups }: { groups: SearchGroup[] }) {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const phone = usePhone()
  const compact = useCompact()
  const [expanded, setExpanded] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const shortcut = searchShortcut()
  const words = text.trim()
  const settled = useSettled(words)
  const settling = settled !== words
  // Each text has its own answer, so a slow answer to an old text can't replace a newer one.
  const { data, isError } = useQuery({
    queryKey: ['search', settled],
    queryFn: () => api.search(settled),
    enabled: settled !== '',
    retry: false,
  })

  const groups = toGroups(searchGroups, data)
  const showing = open && words !== ''
  // While typing, the last answer is for other words, so there is nothing to pick yet.
  const options = showing && !settling ? groups.flatMap((g) => g.options) : []
  const current: Option | undefined = options[highlighted]

  useEffect(() => {
    if (expanded) input.current?.focus()
  }, [expanded])

  useEffect(() => {
    function onShortcut(e: globalThis.KeyboardEvent) {
      if (!isSearchShortcut(e)) return
      e.preventDefault()
      // An open dialog or card menu keeps the focus, and Radix hides the rest of the page from screen readers.
      if ((input.current ?? opener.current)?.closest('[aria-hidden="true"]')) return
      // On a phone, the box must be on the page before it can take the focus.
      flushSync(() => setExpanded(true))
      input.current?.focus()
      input.current?.select()
    }
    document.addEventListener('keydown', onShortcut)
    return () => document.removeEventListener('keydown', onShortcut)
  }, [])

  function close() {
    setOpen(false)
    setExpanded(false)
  }

  function closeToButton() {
    opener.current?.focus()
    close()
  }

  function choose(option: Option) {
    setText('')
    close()
    navigate(option.path)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') return closeToButton()
    if (e.key === 'Enter' && current) return choose(current)
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    setOpen(true)
    if (options.length === 0) return
    setHighlighted(nextHighlight(highlighted, e.key === 'ArrowDown', options.length))
  }

  const note = showing ? searchNote(words, settling || (!data && !isError), isError, options.length) : null
  const total = groups.reduce((sum, g) => sum + g.total, 0)

  const box = (
    <search className="finder" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && close()}>
      <label className="search">
        <SearchIcon size={16} />
        <span className="sr-only">{boxLabel(searchGroups)}</span>
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-expanded={showing}
          aria-controls="search-results"
          aria-autocomplete="list"
          aria-activedescendant={current && optionId(current.path)}
          autoComplete="off"
          placeholder={compact ? SHORT_PLACEHOLDER : PLACEHOLDER}
          aria-keyshortcuts={shortcut.ariaKeys}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setHighlighted(-1)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {!phone && text === '' && (
          <span className="finder-keys" aria-hidden="true">
            {shortcut.hint}
          </span>
        )}
      </label>
      {phone && (
        <button type="button" className="icon-btn" aria-label="Close search" onClick={closeToButton}>
          <CrossIcon size={20} />
        </button>
      )}
      <p className="sr-only" aria-live="polite" data-testid="search-count">
        {showing && (note ?? plural(total, 'result'))}
      </p>
      {showing && <ResultsPanel note={note} groups={groups} current={current} onChoose={choose} />}
    </search>
  )
  if (!phone) return box
  return (
    <>
      <button
        type="button"
        ref={opener}
        className="icon-btn"
        aria-label="Search"
        aria-expanded={expanded}
        onClick={() => setExpanded(true)}
      >
        <SearchIcon size={22} />
      </button>
      {expanded && box}
    </>
  )
}

function ResultsPanel({
  note,
  groups,
  current,
  onChoose,
}: {
  note: string | null
  groups: Group[]
  current: Option | undefined
  onChoose: (option: Option) => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // jsdom has no scrollIntoView.
    if (current) panel.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [current])
  return (
    <div className="finder-panel" ref={panel}>
      {note && (
        <p className="finder-note" aria-hidden="true">
          {note}
        </p>
      )}
      <div id="search-results" role="listbox" aria-label="Search results">
        {!note && groups.map((g) => <ResultGroup key={g.label} group={g} current={current} onChoose={onChoose} />)}
      </div>
    </div>
  )
}

function ResultGroup({
  group,
  current,
  onChoose,
}: {
  group: Group
  current: Option | undefined
  onChoose: (option: Option) => void
}) {
  const { label, total, options } = group
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form fields, not for a group of options
    <div role="group" aria-label={label} className="finder-group">
      <div className="menu-label" aria-hidden="true">
        {label}
      </div>
      {options.map((o) => (
        <ResultOption key={o.path} option={o} selected={o === current} onChoose={() => onChoose(o)} />
      ))}
      {total > options.length && (
        <div className="finder-more">
          Showing {options.length} of {total}. Type more to narrow it down.
        </div>
      )}
    </div>
  )
}

function ResultOption({ option, selected, onChoose }: { option: Option; selected: boolean; onChoose: () => void }) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard is handled in the search box, which keeps the focus
    <div
      id={optionId(option.path)}
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      className="finder-option"
      // Keep the focus in the box, so the panel doesn't close before the click.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onChoose}
    >
      {option.content}
    </div>
  )
}
