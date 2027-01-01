import { useState } from 'react'
import { Input, PageHeader } from '../../components/ui'
import { useModuleData } from '../../data/DataContext'

const EMPTY = { commitments: [], expenses: [], paid: [], budgets: [], incomes: [], rules: [] }
const CATEGORIES = ['Food', 'Transport', 'Other'] // your own ones appear once used
const STEPS = [
  ['paid', 'Paid'],
  ['saved', 'Bank receipt'],
  ['owner', "Owner's receipt"],
  ['sent', 'Sent to owner'],
]

// Steps a bill has unless you change them
const DEFAULT_RULE = { paid: true, saved: true, owner: false, sent: false }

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
  const {
    commitments = [],
    expenses = [],
    paid = [],
    budgets = [],
    incomes = [],
    rules = [],
  } = data

  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [budgetInput, setBudgetInput] = useState(null) // null = not editing
  const [bill, setBill] = useState(null) // commitment form
  const [spend, setSpend] = useState(null) // daily expense form
  const [income, setIncome] = useState(null) // income form
  const [sortBy, setSortBy] = useState('date')
  // Commitments start collapsed on phones, open on wider screens
  const [showBills, setShowBills] = useState(() => window.matchMedia('(min-width: 768px)').matches)

  // Which owner steps each bill needs, saved with your data
  const ruleFor = (name) => ({ ...DEFAULT_RULE, ...rules.find((r) => r.name === name) })
  const stepsFor = (b) => {
    const rule = ruleFor(b.name)
    return STEPS.filter(([step]) => rule[step])
  }

  // The latest allocation set in this month or earlier carries over
  const budget =
    budgets.filter((b) => b.month <= month).sort((a, b) => b.month.localeCompare(a.month))[0]
      ?.amount ?? 0
  const bills = commitments.filter((c) => c.from <= month && (!c.to || month < c.to))
  // Daily expenses, newest first by default
  const byDate = (a, b) => b.date.localeCompare(a.date)
  const sorters = {
    date: byDate,
    highest: (a, b) => b.amount - a.amount || byDate(a, b),
    lowest: (a, b) => a.amount - b.amount || byDate(a, b),
  }
  const spent = expenses.filter((e) => e.date.startsWith(month)).sort(sorters[sortBy])

  // Records saved under the old Extra income have a date and no "from": treat them as one-off
  const asIncome = (i) => {
    if (i.from) return i
    const from = i.date.slice(0, 7)
    return { ...i, source: i.source ?? i.category, from, to: shiftMonth(from, 1), legacy: true }
  }
  const earnings = incomes.map(asIncome).filter((i) => i.from <= month && (!i.to || month < i.to))

  const isCurrent = month === today().slice(0, 7)
  const [y, m] = month.split('-').map(Number)
  const daysLeft = new Date(y, m, 0).getDate() - new Date().getDate() + 1
  const stepId = (step, id) => `${step}-${month}-${id}`
  const isDone = (step, id) => paid.some((p) => p.id === stepId(step, id))
  const isReceived = (i) => i.legacy || isDone('received', i.id)
  const received = earnings.filter(isReceived)
  const pending = sum(earnings) - sum(received)
  const left = budget - sum(bills) - sum(spent) // income is tracked separately
  const doneCount = bills.filter((b) => stepsFor(b).every(([s]) => isDone(s, b.id))).length
  const categories = [...new Set([...CATEGORIES, ...expenses.map((e) => e.category)])]

  const changeMonth = (n) => {
    setMonth(shiftMonth(month, n))
    setBudgetInput(null)
    setBill(null)
    setSpend(null)
    setIncome(null)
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

  const toggleStep = (step, id) =>
    update((d) => {
      const list = d.paid ?? []
      const key = stepId(step, id)
      return {
        ...d,
        paid: list.some((p) => p.id === key)
          ? list.filter((p) => p.id !== key)
          : [...list, { id: key }],
      }
    })

  const editBill = (b) => {
    const { paid, saved, owner, sent } = ruleFor(b.name)
    setBill({ ...b, amount: String(b.amount), paid, saved, owner, sent })
  }

  // Changes apply from the viewed month onward, so past months stay as they were
  const saveBill = (e) => {
    e.preventDefault()
    const name = bill.name.trim()
    const amount = Number(bill.amount)
    // 0 is allowed, a blank or negative amount is not
    if (!name || bill.amount === '' || !(amount >= 0)) return
    const old = commitments.find((c) => c.id === bill.id)
    update((d) => {
      const list = d.commitments ?? []
      const rule = {
        id: `rule-${name}`,
        name,
        paid: !!bill.paid,
        saved: !!bill.saved,
        owner: !!bill.owner,
        sent: !!bill.sent,
      }
      const next = { ...d, rules: [...(d.rules ?? []).filter((r) => r.name !== name), rule] }
      // Only the checkboxes changed, so leave the bill itself alone
      if (old && old.name === name && old.amount === amount) return next
      if (old && old.from === month) {
        return {
          ...next,
          commitments: list.map((c) => (c.id === old.id ? { ...c, name, amount } : c)),
        }
      }
      const added = { id: newId('bill'), name, amount, from: month }
      if (!old) return { ...next, commitments: [...list, added] }
      if (old.to) added.to = old.to
      return {
        ...next,
        commitments: [...list.map((c) => (c.id === old.id ? { ...c, to: month } : c)), added],
        paid: (d.paid ?? []).map((p) => {
          const found = STEPS.find(([s]) => p.id === stepId(s, old.id))
          return found ? { id: stepId(found[0], added.id) } : p
        }),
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

  // Unticking an old Extra income record converts it to the new shape, which starts unticked
  const toggleReceived = (i) => {
    if (!i.legacy) return toggleStep('received', i.id)
    update((d) => ({
      ...d,
      incomes: d.incomes.map((x) =>
        x.id === i.id
          ? { id: i.id, source: i.source, amount: i.amount, repeat: false, from: i.from, to: i.to }
          : x
      ),
    }))
  }

  const saveIncome = (e) => {
    e.preventDefault()
    const source = income.source.trim()
    const amount = Number(income.amount)
    if (!source || income.amount === '' || !(amount >= 0)) return
    const old = earnings.find((i) => i.id === income.id)
    const inPlace = old && old.from === month
    const id = inPlace ? old.id : newId('income')
    const item = { id, source, amount, repeat: income.repeat, from: month }
    if (!income.repeat) item.to = shiftMonth(month, 1)
    else if (old?.repeat && old.to) item.to = old.to

    update((d) => {
      const list = d.incomes ?? []
      let paid = d.paid ?? []
      // Keep this month's Received tick when editing
      if (old?.legacy) paid = [...paid, { id: stepId('received', id) }]
      else if (old && !inPlace) {
        paid = paid.map((p) =>
          p.id === stepId('received', old.id) ? { id: stepId('received', id) } : p
        )
      }
      let next
      if (!old) next = [...list, item]
      else if (inPlace) next = list.map((x) => (x.id === old.id ? item : x))
      else next = [...list.map((x) => (x.id === old.id ? { ...x, to: month } : x)), item]
      return { ...d, incomes: next, paid }
    })
    setIncome(null)
  }

  const removeIncome = (i) => {
    const question = i.repeat
      ? `Stop "${i.source}" from this month onward?`
      : `Delete "${i.source}"?`
    if (!window.confirm(question)) return
    update((d) => ({
      ...d,
      incomes:
        i.from === month
          ? d.incomes.filter((x) => x.id !== i.id)
          : d.incomes.map((x) => (x.id === i.id ? { ...x, to: month } : x)),
    }))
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
          Allocated {rm(budget)}. Commitments {rm(sum(bills))}.
          Daily {rm(sum(spent))}.
        </p>
        {earnings.length > 0 && (
          <p className="text-xs text-zinc-500">
            Income received {rm(sum(received))}. Not received yet {rm(pending)}.
          </p>
        )}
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

      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
        <section className={card}>
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              <button
                type="button"
                className="py-1 text-left"
                aria-expanded={showBills}
                onClick={() => setShowBills(!showBills)}
              >
                {showBills ? '▾' : '▸'} Commitments ({doneCount} of {bills.length} done)
              </button>
            </h3>
            <button className={link} onClick={() => setBill({ name: '', amount: '', ...DEFAULT_RULE })}>
              + Add commitment
            </button>
          </div>

          {bill && (
            <form onSubmit={saveBill} className={`mb-2 space-y-2 ${card}`}>
              {field(bill, setBill, 'name', { placeholder: 'Name' })}
              {field(bill, setBill, 'amount', { type: 'number', min: '0', step: '0.01', placeholder: 'Amount (RM)' })}
              {[
                ['paid', 'Track payment'],
                ['saved', 'Keep bank receipt'],
                ['owner', 'Owner gives a receipt'],
                ['sent', 'Send receipt to owner'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={!!bill[key]}
                    onChange={(e) => setBill({ ...bill, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
              {formButtons(() => setBill(null))}
            </form>
          )}

          {showBills && (
            <ul className={list}>
              {bills.map((b) => (
                <li key={b.id} className={row}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{b.name}</p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      {stepsFor(b).map(([step, label]) => (
                        <label key={step} className="flex items-center gap-1 text-xs">
                          <input
                            type="checkbox"
                            checked={isDone(step, b.id)}
                            onChange={() => toggleStep(step, b.id)}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">{rm(b.amount)}</span>
                  <button className={link} onClick={() => editBill(b)}>Edit</button>
                  <button className={link} onClick={() => removeBill(b)}>Stop</button>
                </li>
              ))}
            </ul>
          )}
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

          <label className="mb-1 flex items-center gap-2 text-xs text-zinc-500">
            Sort by
            <select
              className="rounded border border-zinc-200 bg-transparent px-1 py-1 dark:border-zinc-800"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="date">Date (newest)</option>
              <option value="highest">Highest value</option>
              <option value="lowest">Lowest value</option>
            </select>
          </label>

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
                <span className="shrink-0 text-sm font-semibold">{rm(x.amount)}</span>
                <button className={link} onClick={() => setSpend({ ...x, amount: String(x.amount) })}>
                  Edit
                </button>
                <button className={link} onClick={() => removeSpend(x.id)}>Delete</button>
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Income ({received.length} of {earnings.length} received)
            </h3>
            <button className={link} onClick={() => setIncome({ source: '', amount: '', repeat: true })}>
              + Add income
            </button>
          </div>

          {income && (
            <form onSubmit={saveIncome} className={`mb-2 space-y-2 ${card}`}>
              {field(income, setIncome, 'source', { placeholder: 'Source' })}
              {field(income, setIncome, 'amount', { type: 'number', min: '0', step: '0.01', placeholder: 'Amount (RM)' })}
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={income.repeat}
                  onChange={(e) => setIncome({ ...income, repeat: e.target.checked })}
                />
                Repeat every month
              </label>
              {formButtons(() => setIncome(null))}
            </form>
          )}

          {earnings.length === 0 && (
            <p className="text-sm text-zinc-500">No income this month. Tap + Add income to record some.</p>
          )}

          <ul className={list}>
            {earnings.map((i) => (
              <li key={i.id} className={row}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{i.source}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3">
                    <label className="flex items-center gap-1 text-xs">
                      <input type="checkbox" checked={isReceived(i)} onChange={() => toggleReceived(i)} />
                      Received
                    </label>
                    <span className="text-xs text-zinc-500">{i.repeat ? 'Monthly' : 'One-off'}</span>
                  </div>
                </div>
                <span className="shrink-0 text-sm font-semibold">{rm(i.amount)}</span>
                <button
                  className={link}
                  onClick={() =>
                    setIncome({ id: i.id, source: i.source, amount: String(i.amount), repeat: !!i.repeat })
                  }
                >
                  Edit
                </button>
                <button className={link} onClick={() => removeIncome(i)}>
                  {i.repeat ? 'Stop' : 'Delete'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}