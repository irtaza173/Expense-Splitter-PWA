<div align="center">

# ÷ Splitly: Expense Splitter PWA

**Split trip and flat expenses, see who owes whom, and settle up in the fewest payments. Installable and works offline.**

![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?logo=pwa)
![Vercel](https://img.shields.io/badge/deployed%20on-Vercel-000?logo=vercel)
![License](https://img.shields.io/badge/license-MIT-green)

### [▶ Live demo](https://irtaza-splitly.vercel.app)

<img src="docs/screenshot.png" alt="Splitly screens: expenses, settle up, new expense and balances" width="100%" />

</div>

## ✨ Features

- **Groups** for trips, flats or events, in **PKR or USD**
- **Three ways to split:** equally, exact amounts, or by shares (for example, someone who ate double)
- **Balances** per person with a visual bar
- **Settle up** in the fewest payments: a greedy debtor/creditor match settles *n* people in at most *n − 1* transfers
- **Mark paid** records a settlement, and you can undo it
- **Share summary** through the phone's share sheet, or copied to the clipboard
- **Offline-first PWA:** service worker precache and an installable manifest; data is kept in `localStorage`

## 🧮 Money without rounding bugs

All amounts are stored as **integer minor units** (paisa or cents). Splitting Rs 10 three ways gives 3.33 + 3.33 + 3.34, never 9.99. Leftover units go to the largest remainders:

```ts
allocate(1000, { a: 1, b: 1, c: 1 }) // → { a: 334, b: 333, c: 333 }
```

The split logic is pure TypeScript with unit tests (`npm test`, Node's built-in test runner).

## 🚀 Run locally

```bash
npm install
npm run dev
npm test
npm run build
```

## License

MIT © Irtaza Nadeem
