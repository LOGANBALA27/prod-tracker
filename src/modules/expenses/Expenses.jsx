import { useState } from 'react'
import { Input, PageHeader } from '../../components/ui'
import { useModuleData } from '../../data/DataContext'

const EMPTY = { commitments: [], expenses: [], paid: [], budgets: [] }
const CATEGORIES = ['Food', 'Barber', 'Treats', 'Transport', 'Other']

const newId = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local time
const shiftMonth = (month, n) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1 + n, 1).toLocaleDateString('en-CA').slice(0, 7)
}
const rm = (n) =>
  `RM ${n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const sum = (list) => list.reduce((t, x) => t + x.amount, 0)

const card = 'rounded-lg border border-zinc-200 p-3 dark:border-zinc-800'
const primary = 'rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-white'
const row = 'flex items-center gap-2 py-1.5'
const list = 'max-h-56 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800'
const link = 'px-1 py-1 text-xs text-zinc-500 hover:underline'

export default function Expenses() {
  const [data, update] = useModuleData('expenses', EMPTY)
  const { commitments = [], expenses = [], paid = [], budgets = [] } = data

  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [budgetInput, setBudgetInput] = useState(null) // null = not editing
  const [bill, setBill] = useState(null) // commitment form
  const [spend, setSpend] = useState(null) // daily expense form

  // The latest allocation set in this month or earlier carries over
  const budget =
    budgets.filter((b) => b.month <= month).sort((a, b) => b.month.localeCompare(a.month))[0]
      ?.amount ?? 0
  const bills = commitments
    .filter((c) => c.from <= month && (!c.to || month < c.to))
    .sort((a, b) => a.due - b.due)
  const spent = expenses
    .filter((e) => e.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date))
  const left = budget - sum(bills) - sum(spent)

  const isCurrent = month === today().slice(0, 7)
  const [y, m] = month.split('-').map(Number)
  const daysLeft = new Date(y, m, 0).getDate() - new Date().getDate() + 1
  const paidId = (id) => `paid-${month}-${id}`
  const isPaid = (id) => paid.some((p) => p.id === paidId(id))
  const categories = [...new Set([...CATEGORIES, ...expenses.map((e) => e.category)])]

  const changeMonth = (n) => {
    setMonth(shiftMonth(month, n))
    setBudgetInput(null)
    setBill(null)
    setSpend(null)
  }

  const saveBudget = (e) => {
    e.preventDefault()
    const amount = Number(budgetInput)
    if (!(amount >= 0) || budgetInput === '') return
    update((d) => ({
      ...d,
      budgets: [
        ...(d.budgets ?? []).filter((b) => b.month !== month),
        { id: `budget-${month}`, month, amount },
      ],
    }))
    setBudgetInput(null)
  }

  const togglePaid = (id) =>
    update((d) => {
      const list = d.paid ?? []
      const key = paidId(id)
      return {
        ...d,
        paid: list.some((p) => p.id === key)
          ? list.filter((p) => p.id !== key)
          : [...list, { id: key }],
      }
    })

  // Changes apply from the viewed month onward, so past months stay as they were
  const saveBill = (e) => {
    e.preventDefault()
    const name = bill.name.trim()
    const amount = Number(bill.amount)
    const due = Number(bill.due)
    if (!name || !(amount > 0) || !(due >= 1 && due <= 31)) return
    const old = commitments.find((c) => c.id === bill.id)
    update((d) => {
      const list = d.commitments ?? []
      if (old && old.from === month) {
        return {
          ...d,
          commitments: list.map((c) => (c.id === old.id ? { ...c, name, amount, due } : c)),
        }
      }
      const added = { id: newId('bill'), name, amount, due, from: month }
      if (!old) return { ...d, commitments: [...list, added] }
      if (old.to) added.to = old.to
      return {
        ...d,
        commitments: [...list.map((c) => (c.id === old.id ? { ...c, to: month } : c)), added],
        paid: (d.paid ?? []).map((p) =>
          p.id === paidId(old.id) ? { id: paidId(added.id) } : p
        ),
      }
    })
    setBill(null)
  }

  const removeBill = (bill) => {
    if (!window.confirm(`Stop "${bill.name}" from this month onward?`)) return
    update((d) => ({
      ...d,
      commitments:
        bill.from === month
          ? d.commitments.filter((c) => c.id !== bill.id)
          : d.commitments.map((c) => (c.id === bill.id ? { ...c, to: month } : c)),
    }))
  }

  const saveSpend = (e) => {
    e.preventDefault()
    const amount = Number(spend.amount)
    const category = spend.category.trim()
    if (!(amount > 0) || !category || !spend.date) return
    const item = { ...spend, amount, category, id: spend.id ?? newId('spend') }
    update((d) => ({
      ...d,
      expenses: spend.id
        ? d.expenses.map((x) => (x.id === item.id ? item : x))
        : [...(d.expenses ?? []), item],
    }))
    setSpend(null)
  }

  const removeSpend = (id) => {
    if (!window.confirm('Delete this expense?')) return
    update((d) => ({ ...d, expenses: d.expenses.filter((x) => x.id !== id) }))
  }

  const field = (form, setForm, key, props) => (
    <Input
      {...props}
      aria-label={props.placeholder || key}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
    />
  )

  const formButtons = (close) => (
    <div className="flex gap-3">
      <button type="submit" className={primary}>Save</button>
      <button type="button" className={link} onClick={close}>Cancel</button>
    </div>
  )

  return (
    <>
      <PageHeader title="Expenses" />

      <div className="mb-2 flex items-center justify-between">
        <button className={link} onClick={() => changeMonth(-1)}>‹ Previous</button>
        <p className="font-semibold">
          {new Date(y, m - 1).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' })}
        </p>
        <button className={link} onClick={() => changeMonth(1)}>Next ›</button>
      </div>

      <section className={`mb-3 ${card}`}>
        <p className="text-sm text-zinc-500">{left < 0 ? 'Over by' : 'Left to spend'}</p>
        <p className={`text-2xl font-semibold ${left < 0 ? 'text-red-500' : ''}`}>
          {rm(Math.abs(left))}
        </p>
        {isCurrent && left > 0 && (
          <p className="text-xs text-zinc-500">
            About {rm(left / daysLeft)} a day for {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
          </p>
        )}
        <p className="text-xs text-zinc-500">
          Allocated {rm(budget)}. Commitments {rm(sum(bills))}. Daily {rm(sum(spent))}.
        </p>
        {budgetInput === null ? (
          <button className={link} onClick={() => setBudgetInput(budget ? String(budget) : '')}>
            Set allocation
          </button>
        ) : (
          <form onSubmit={saveBudget} className="mt-2 space-y-2">
            <Input
              type="number"
              min="0"
              step="0.01"
              aria-label="Monthly allocation"
              placeholder="Monthly allocation (RM)"
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
            />
            {formButtons(() => setBudgetInput(null))}
          </form>
        )}
      </section>

      <div className="grid items-start gap-3 md:grid-cols-2">
      <section className={card}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          Commitments ({bills.filter((b) => isPaid(b.id)).length} of {bills.length} paid)
        </h3>
        <button className={link} onClick={() => setBill({ name: '', amount: '', due: '1' })}>
          + Add commitment
        </button>
      </div>

      {bill && (
        <form onSubmit={saveBill} className={`mb-2 space-y-2 ${card}`}>
          {field(bill, setBill, 'name', { placeholder: 'Name, e.g. Rental' })}
          {field(bill, setBill, 'amount', { type: 'number', min: '0', step: '0.01', placeholder: 'Amount (RM)' })}
          <label className="block text-xs text-zinc-500">
            Due day of the month (1–31)
            {field(bill, setBill, 'due', { type: 'number', min: '1', max: '31' })}
          </label>
          {formButtons(() => setBill(null))}
        </form>
      )}

      <ul className={list}>
        {bills.map((b) => (
          <li key={b.id} className={row}>
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0"
              aria-label={`${b.name} paid`}
              checked={isPaid(b.id)}
              onChange={() => togglePaid(b.id)}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{b.name}</p>
              <p className="text-xs text-zinc-500">Due day {b.due}</p>
            </div>
            <span className="text-sm font-semibold">{rm(b.amount)}</span>
            <button className={link} onClick={() => setBill({ ...b })}>Edit</button>
            <button className={link} onClick={() => removeBill(b)}>Stop</button>
          </li>
        ))}
      </ul>

      </section>

      <section className={card}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Daily expenses</h3>
        <button
          className={primary}
          onClick={() =>
            setSpend({ amount: '', category: 'Food', note: '', date: isCurrent ? today() : `${month}-01` })
          }
        >
          + Add
        </button>
      </div>

      {spend && (
        <form onSubmit={saveSpend} className={`mb-2 space-y-2 ${card}`}>
          {field(spend, setSpend, 'amount', { type: 'number', min: '0', step: '0.01', placeholder: 'Amount (RM)' })}
          {field(spend, setSpend, 'category', { list: 'expense-categories', placeholder: 'Category' })}
          <datalist id="expense-categories">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
          {field(spend, setSpend, 'note', { placeholder: 'Note (optional)' })}
          {field(spend, setSpend, 'date', { type: 'date' })}
          {formButtons(() => setSpend(null))}
        </form>
      )}

      {spent.length === 0 && (
        <p className="text-sm text-zinc-500">No daily expenses this month. Tap + Add to record one.</p>
      )}

      <ul className={list}>
        {spent.map((x) => (
          <li key={x.id} className={row}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{x.category}{x.note && `: ${x.note}`}</p>
              <p className="text-xs text-zinc-500">{x.date}</p>
            </div>
            <span className="text-sm font-semibold">{rm(x.amount)}</span>
            <button className={link} onClick={() => setSpend({ ...x, amount: String(x.amount) })}>
              Edit
            </button>
            <button className={link} onClick={() => removeSpend(x.id)}>Delete</button>
          </li>
        ))}
      </ul>
      </section>
      </div>
    </>
  )
}