import { useState, useEffect, useRef } from 'react'
import FullCalendar from '@fullcalendar/react'
import themePlugin from '@fullcalendar/react/themes/classic'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import listPlugin from '@fullcalendar/react/list'
import interactionPlugin from '@fullcalendar/react/interaction'
import '@fullcalendar/react/skeleton.css'
import '@fullcalendar/react/themes/classic/theme.css'
import '@fullcalendar/react/themes/classic/palette.css'
import { Input, PageHeader } from '../../components/ui'
import { useModuleData } from '../../data/DataContext'

const EMPTY = { events: [] }
const link = 'px-1 py-1 text-xs text-zinc-500 hover:underline'

export default function Calendar() {
  const [data, update] = useModuleData('calendar', EMPTY)
  const events = data.events ?? []
  const [form, setForm] = useState(null)

  const probe = useRef(null)
const [dark, setDark] = useState(false)

useEffect(() => {
  const check = () => setDark(getComputedStyle(probe.current).display !== 'none')
  check()
  const observer = new MutationObserver(check)
  observer.observe(document.documentElement, { attributes: true })
  observer.observe(document.body, { attributes: true })
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', check)
  return () => {
    observer.disconnect()
    media.removeEventListener('change', check)
  }
}, [])

  const blank = (date) => ({ title: '', date, time: '' })

  const save = (e) => {
    e.preventDefault()
    const title = form.title.trim()
    if (!title || !form.date) return
    const item = {
      ...form,
      title,
      id: form.id ?? `event-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    }
    update((d) => ({
      ...d,
      events: form.id
        ? d.events.map((x) => (x.id === item.id ? item : x))
        : [...(d.events ?? []), item],
    }))
    setForm(null)
  }

  const remove = () => {
    if (!window.confirm('Delete this event?')) return
    update((d) => ({ ...d, events: d.events.filter((x) => x.id !== form.id) }))
    setForm(null)
  }

  const field = (key, props) => (
    <Input
      {...props}
      aria-label={key}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  )

  return (
    <>
      <PageHeader title="Calendar" />

      <button
        className="mb-2 rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-white"
        onClick={() => setForm(blank(new Date().toLocaleDateString('en-CA')))}
      >
        + Add event
      </button>

      {form && (
        <form
          onSubmit={save}
          className="mb-3 space-y-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
        >
          {field('title', { placeholder: 'Event name' })}
          {field('date', { type: 'date' })}
          {field('time', { type: 'time' })}
          <div className="flex gap-3">
            <button type="submit" className={link}>Save</button>
            <button type="button" className={link} onClick={() => setForm(null)}>Cancel</button>
            {form.id && (
              <button type="button" className={link} onClick={remove}>Delete</button>
            )}
          </div>
        </form>
      )}

      {/* Kept light in dark mode so the calendar stays readable */}
      <span ref={probe} className="hidden dark:inline" />
        <div className="rounded-lg p-2 text-sm">
        <FullCalendar
          plugins={[themePlugin, dayGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          colorScheme={dark ? 'dark' : 'light'}
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,listMonth' }}
          height="auto"
          events={events.map((e) => ({
            id: e.id,
            title: e.title,
            start: e.time ? `${e.date}T${e.time}` : e.date,
          }))}
          dateClick={(info) => setForm(blank(info.dateStr))}
          eventClick={(info) => {
            const found = events.find((x) => x.id === info.event.id)
            if (found) setForm({ ...found })
          }}
        />
      </div>
    </>
  )
}