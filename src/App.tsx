import { useMemo, useState, type FormEvent } from 'react';
import {
  balances,
  formatMoney,
  settleUp,
  shareOf,
  toMinor,
  totalSpent,
  type Currency,
  type Expense,
  type Group,
  type SplitType,
} from './lib/split';
import { today, uid, useStore, type Action } from './store';

type Tab = 'expenses' | 'balances' | 'settle';
const CATEGORIES = ['Food', 'Stay', 'Travel', 'Fun', 'Groceries', 'Bills', 'Other'];
const CATEGORY_ICON: Record<string, string> = { Food: '🍽', Stay: '🏨', Travel: '🚗', Fun: '🎟', Groceries: '🛒', Bills: '💡', Other: '•' };

function Avatar({ name }: { name: string }) {
  const hue = [...name].reduce((h, c) => h + c.charCodeAt(0) * 7, 0) % 360;
  return (
    <span className="avatar" style={{ background: `hsl(${hue} 55% 88%)`, color: `hsl(${hue} 45% 28%)` }} aria-hidden>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function ExpenseForm({ group, onDone, dispatch }: { group: Group; onDone: () => void; dispatch: (a: Action) => void }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(group.members[0]?.id ?? '');
  const [category, setCategory] = useState('Food');
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [included, setIncluded] = useState<Record<string, boolean>>(Object.fromEntries(group.members.map((m) => [m.id, true])));
  const [values, setValues] = useState<Record<string, string>>({});

  const total = toMinor(Number(amount) || 0);
  const exactSum = group.members.reduce((s, m) => s + (included[m.id] ? toMinor(Number(values[m.id]) || 0) : 0), 0);
  const people = group.members.filter((m) => included[m.id]);

  let error = '';
  if (!title.trim()) error = 'Add a description';
  else if (total <= 0) error = 'Enter an amount';
  else if (people.length === 0) error = 'Pick at least one person';
  else if (splitType === 'exact' && exactSum !== total)
    error = `Exact amounts add up to ${formatMoney(exactSum, group.currency)}, not ${formatMoney(total, group.currency)}`;
  else if (splitType === 'shares' && people.every((m) => !(Number(values[m.id]) > 0))) error = 'Give at least one share';

  function submit(e: FormEvent) {
    e.preventDefault();
    if (error) return;
    const split: Record<string, number> = {};
    for (const m of people) {
      if (splitType === 'equal') split[m.id] = 1;
      if (splitType === 'exact') split[m.id] = toMinor(Number(values[m.id]) || 0);
      if (splitType === 'shares') split[m.id] = Number(values[m.id]) || 0;
    }
    const expense: Expense = { id: uid(), title: title.trim(), amount: total, paidBy, splitType, split, category, date: today() };
    dispatch({ type: 'addExpense', expense });
    onDone();
  }

  return (
    <form className="sheet" onSubmit={submit}>
      <div className="sheet-head">
        <h2>New expense</h2>
        <button type="button" className="icon-btn" onClick={onDone} aria-label="Close">✕</button>
      </div>
      <label>Description<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Dinner" autoFocus /></label>
      <div className="row">
        <label>Amount ({group.currency})<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" /></label>
        <label>Paid by
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {group.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      </div>
      <div className="cats" role="radiogroup" aria-label="Category">
        {CATEGORIES.map((c) => (
          <button type="button" key={c} role="radio" aria-checked={category === c} className={category === c ? 'on' : ''} onClick={() => setCategory(c)}>
            {CATEGORY_ICON[c]} {c}
          </button>
        ))}
      </div>
      <div className="seg" role="tablist" aria-label="Split type">
        {(['equal', 'exact', 'shares'] as SplitType[]).map((t) => (
          <button type="button" key={t} role="tab" aria-selected={splitType === t} className={splitType === t ? 'on' : ''} onClick={() => setSplitType(t)}>
            {t === 'equal' ? 'Equally' : t === 'exact' ? 'Exact amounts' : 'By shares'}
          </button>
        ))}
      </div>
      <ul className="split-list">
        {group.members.map((m) => (
          <li key={m.id}>
            <label className="check">
              <input type="checkbox" checked={!!included[m.id]} onChange={(e) => setIncluded({ ...included, [m.id]: e.target.checked })} />
              <Avatar name={m.name} /> {m.name}
            </label>
            {splitType !== 'equal' && included[m.id] && (
              <input
                className="small"
                inputMode="decimal"
                aria-label={`${m.name} ${splitType === 'exact' ? 'amount' : 'shares'}`}
                placeholder={splitType === 'exact' ? '0' : '1'}
                value={values[m.id] ?? ''}
                onChange={(e) => setValues({ ...values, [m.id]: e.target.value.replace(/[^\d.]/g, '') })}
              />
            )}
            {splitType === 'equal' && included[m.id] && total > 0 && (
              <span className="muted">{formatMoney(Math.round(total / people.length), group.currency)}</span>
            )}
          </li>
        ))}
      </ul>
      {error && title && <p className="hint">{error}</p>}
      <button className="primary wide" disabled={!!error}>Add expense</button>
    </form>
  );
}

function NewGroupForm({ onDone, dispatch }: { onDone: () => void; dispatch: (a: Action) => void }) {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<Currency>('PKR');
  const [members, setMembers] = useState('');
  const list = members.split(',').map((s) => s.trim()).filter(Boolean);
  return (
    <form
      className="sheet"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || list.length < 2) return;
        dispatch({ type: 'addGroup', name: name.trim(), currency, members: list });
        onDone();
      }}
    >
      <div className="sheet-head">
        <h2>New group</h2>
        <button type="button" className="icon-btn" onClick={onDone} aria-label="Close">✕</button>
      </div>
      <label>Group name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Flatmates, Hunza trip…" autoFocus /></label>
      <label>People (comma separated)<input value={members} onChange={(e) => setMembers(e.target.value)} placeholder="Ali, Sara, Hamza" /></label>
      <div className="seg">
        {(['PKR', 'USD'] as Currency[]).map((c) => (
          <button type="button" key={c} className={currency === c ? 'on' : ''} onClick={() => setCurrency(c)}>{c}</button>
        ))}
      </div>
      <button className="primary wide" disabled={!name.trim() || list.length < 2}>Create group</button>
    </form>
  );
}

export default function App() {
  const [state, dispatch] = useStore();
  const [tab, setTab] = useState<Tab>('expenses');
  const [sheet, setSheet] = useState<'expense' | 'group' | null>(null);
  const [copied, setCopied] = useState(false);
  const group = state.groups.find((g) => g.id === state.activeId) ?? null;

  const bal = useMemo(() => (group ? balances(group) : {}), [group]);
  const plan = useMemo(() => settleUp(bal), [bal]);
  const name = (id: string) => group?.members.find((m) => m.id === id)?.name ?? '?';
  const money = (v: number) => formatMoney(v, group?.currency ?? 'PKR');

  async function share() {
    if (!group) return;
    const lines = [
      `${group.name}: ${money(totalSpent(group))} spent`,
      ...(plan.length ? plan.map((t) => `• ${name(t.from)} pays ${name(t.to)} ${money(t.amount)}`) : ['• All settled up ✅']),
    ];
    const text = lines.join('\n');
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      /* share cancelled */
    }
  }

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden>÷</span>
          <span>Splitly</span>
        </div>
        {state.groups.length > 0 && (
          <select className="group-select" aria-label="Group" value={state.activeId ?? ''} onChange={(e) => dispatch({ type: 'select', id: e.target.value })}>
            {state.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )}
        <button className="icon-btn" onClick={() => setSheet('group')} aria-label="New group" title="New group">＋</button>
      </header>

      {!group ? (
        <main className="empty">
          <p>No groups yet.</p>
          <button className="primary" onClick={() => setSheet('group')}>Create your first group</button>
        </main>
      ) : (
        <main>
          <section className="hero-card">
            <p className="muted-light">Total spent</p>
            <p className="big">{money(totalSpent(group))}</p>
            <p className="muted-light">
              {group.members.length} people · {group.expenses.length} expenses · {plan.length ? `${plan.length} payments to settle` : 'all settled'}
            </p>
          </section>

          <nav className="tabs" role="tablist">
            {(['expenses', 'balances', 'settle'] as Tab[]).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                {t === 'expenses' ? 'Expenses' : t === 'balances' ? 'Balances' : 'Settle up'}
              </button>
            ))}
          </nav>

          {tab === 'expenses' && (
            <ul className="list">
              {group.expenses.length === 0 && <li className="muted pad">No expenses yet. Tap + to add one.</li>}
              {group.expenses.map((e) => {
                const shares = shareOf(e);
                return (
                  <li key={e.id} className="item">
                    <span className="cat" aria-hidden>{CATEGORY_ICON[e.category] ?? '•'}</span>
                    <div className="grow">
                      <strong>{e.title}</strong>
                      <span className="muted">{name(e.paidBy)} paid · split {Object.keys(shares).length} ways{e.splitType !== 'equal' ? ` (${e.splitType})` : ''}</span>
                    </div>
                    <span className="amt">{money(e.amount)}</span>
                    <button className="icon-btn subtle" aria-label={`Delete ${e.title}`} onClick={() => dispatch({ type: 'deleteExpense', id: e.id })}>✕</button>
                  </li>
                );
              })}
              {group.settlements.map((s) => (
                <li key={s.id} className="item settled">
                  <span className="cat" aria-hidden>✓</span>
                  <div className="grow">
                    <strong>{name(s.from)} paid {name(s.to)}</strong>
                    <span className="muted">Settlement</span>
                  </div>
                  <span className="amt">{money(s.amount)}</span>
                  <button className="icon-btn subtle" aria-label="Undo settlement" onClick={() => dispatch({ type: 'deleteSettlement', id: s.id })}>↺</button>
                </li>
              ))}
            </ul>
          )}

          {tab === 'balances' && (
            <ul className="list">
              {group.members.map((m) => {
                const v = bal[m.id] ?? 0;
                const max = Math.max(1, ...Object.values(bal).map(Math.abs));
                return (
                  <li key={m.id} className="item">
                    <Avatar name={m.name} />
                    <div className="grow">
                      <strong>{m.name}</strong>
                      <div className="balbar"><div className={v >= 0 ? 'pos' : 'neg'} style={{ width: `${(Math.abs(v) / max) * 100}%` }} /></div>
                    </div>
                    <span className={`amt ${v > 0 ? 'pos-t' : v < 0 ? 'neg-t' : ''}`}>
                      {v === 0 ? 'settled' : `${v > 0 ? 'gets back ' : 'owes '}${money(Math.abs(v))}`}
                    </span>
                  </li>
                );
              })}
              <li className="add-member">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const input = e.currentTarget.elements.namedItem('member') as HTMLInputElement;
                    if (input.value.trim()) dispatch({ type: 'addMember', name: input.value.trim() });
                    input.value = '';
                  }}
                >
                  <input name="member" placeholder="Add a person" aria-label="Add a person" />
                  <button className="ghost">Add</button>
                </form>
              </li>
            </ul>
          )}

          {tab === 'settle' && (
            <div>
              <p className="explain">The fewest payments that make everyone even ({plan.length} instead of up to {Math.max(0, group.members.length * (group.members.length - 1) / 2)}).</p>
              <ul className="list">
                {plan.length === 0 && <li className="muted pad">Everyone is even. 🎉</li>}
                {plan.map((t) => (
                  <li key={`${t.from}-${t.to}`} className="item">
                    <Avatar name={name(t.from)} />
                    <div className="grow">
                      <strong>{name(t.from)} → {name(t.to)}</strong>
                      <span className="muted">{money(t.amount)}</span>
                    </div>
                    <button className="ghost" onClick={() => dispatch({ type: 'settle', settlement: { id: uid(), ...t, date: today() } })}>Mark paid</button>
                  </li>
                ))}
              </ul>
              <div className="share-row">
                <button className="primary" onClick={share}>{copied ? 'Copied!' : 'Share summary'}</button>
                <button
                  className="text-btn danger"
                  onClick={() => {
                    if (confirm(`Delete "${group.name}" and all its expenses?`)) dispatch({ type: 'deleteGroup', id: group.id });
                  }}
                >
                  Delete group
                </button>
              </div>
            </div>
          )}

          <button className="fab" onClick={() => setSheet('expense')} aria-label="Add expense">＋</button>
        </main>
      )}

      {sheet && (
        <div className="backdrop" onClick={(e) => e.target === e.currentTarget && setSheet(null)}>
          {sheet === 'expense' && group && <ExpenseForm group={group} dispatch={dispatch} onDone={() => setSheet(null)} />}
          {sheet === 'group' && <NewGroupForm dispatch={dispatch} onDone={() => { setSheet(null); setTab('expenses'); }} />}
        </div>
      )}

      <footer className="foot">
        Works offline · data stays on your device · by <a href="https://irtaza-portfolio.vercel.app/">Irtaza Nadeem</a>
        <br />
        Need an app built? <a href="https://irtaza-portfolio.vercel.app/#contact">Let's talk →</a>
      </footer>
    </div>
  );
}
