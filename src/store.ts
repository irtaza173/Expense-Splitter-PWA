import { useEffect, useReducer } from 'react';
import type { Currency, Expense, Group, Member, Settlement } from './lib/split';

export interface State {
  groups: Group[];
  activeId: string | null;
}

export type Action =
  | { type: 'addGroup'; name: string; currency: Currency; members: string[] }
  | { type: 'deleteGroup'; id: string }
  | { type: 'select'; id: string }
  | { type: 'addMember'; name: string }
  | { type: 'addExpense'; expense: Expense }
  | { type: 'deleteExpense'; id: string }
  | { type: 'settle'; settlement: Settlement }
  | { type: 'deleteSettlement'; id: string }
  | { type: 'replace'; state: State };

const KEY = 'splitwise-lite:v1';

export const uid = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 12);

const today = () => new Date().toISOString().slice(0, 10);

function demoGroup(): Group {
  const m: Member[] = ['Ali', 'Sara', 'Hamza', 'Zoya'].map((name) => ({ id: uid(), name }));
  const [ali, sara, hamza, zoya] = m.map((x) => x.id);
  const all = { [ali]: 1, [sara]: 1, [hamza]: 1, [zoya]: 1 };
  return {
    id: uid(),
    name: 'Murree weekend',
    currency: 'PKR',
    members: m,
    expenses: [
      { id: uid(), title: 'Hotel, 2 nights', amount: 2400000, paidBy: ali, splitType: 'equal', split: all, category: 'Stay', date: today() },
      { id: uid(), title: 'Fuel and tolls', amount: 860000, paidBy: hamza, splitType: 'equal', split: all, category: 'Travel', date: today() },
      { id: uid(), title: 'Dinner at Mall Road', amount: 735000, paidBy: sara, splitType: 'shares', split: { [ali]: 1, [sara]: 1, [hamza]: 2, [zoya]: 1 }, category: 'Food', date: today() },
      { id: uid(), title: 'Chairlift tickets', amount: 300000, paidBy: zoya, splitType: 'equal', split: { [sara]: 1, [hamza]: 1, [zoya]: 1 }, category: 'Fun', date: today() },
    ],
    settlements: [],
  };
}

function initial(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as State;
  } catch {
    /* storage unavailable or corrupt: start fresh */
  }
  const g = demoGroup();
  return { groups: [g], activeId: g.id };
}

function updateActive(state: State, fn: (g: Group) => Group): State {
  return { ...state, groups: state.groups.map((g) => (g.id === state.activeId ? fn(g) : g)) };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'addGroup': {
      const g: Group = {
        id: uid(),
        name: action.name,
        currency: action.currency,
        members: action.members.map((name) => ({ id: uid(), name })),
        expenses: [],
        settlements: [],
      };
      return { groups: [...state.groups, g], activeId: g.id };
    }
    case 'deleteGroup': {
      const groups = state.groups.filter((g) => g.id !== action.id);
      return { groups, activeId: groups[0]?.id ?? null };
    }
    case 'select':
      return { ...state, activeId: action.id };
    case 'addMember':
      return updateActive(state, (g) => ({ ...g, members: [...g.members, { id: uid(), name: action.name }] }));
    case 'addExpense':
      return updateActive(state, (g) => ({ ...g, expenses: [action.expense, ...g.expenses] }));
    case 'deleteExpense':
      return updateActive(state, (g) => ({ ...g, expenses: g.expenses.filter((e) => e.id !== action.id) }));
    case 'settle':
      return updateActive(state, (g) => ({ ...g, settlements: [action.settlement, ...g.settlements] }));
    case 'deleteSettlement':
      return updateActive(state, (g) => ({ ...g, settlements: g.settlements.filter((s) => s.id !== action.id) }));
    case 'replace':
      return action.state;
  }
}

export function useStore() {
  const [state, dispatch] = useReducer(reducer, undefined, initial);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* private mode: keep working in memory */
    }
  }, [state]);
  return [state, dispatch] as const;
}

export { today };
