# Aurex

**A personal finance tracker for your everyday wallets.**

[Open Aurex](https://zaz4mayor.github.io/Aurex/) · [Report an issue](https://github.com/zaz4mayor/Aurex/issues)

Aurex helps you track balances, spending, daily budgets and savings in Indonesian rupiah. It works in your browser and can be installed as a Progressive Web App (PWA) on supported devices.

## Features

- **Wallet dashboard** — View combined balances or switch between individual wallets. Customize wallet names, colors and app links.
- **Transactions** — Record income, expenses and wallet transfers, including transfer fees. Search, filter and export transaction history as CSV.
- **Manual balance sync** — Enter the balance you see in your wallet app. Aurex records the adjustment separately from income and spending.
- **Daily budgets** — Set recurring daily limits by category and see monthly totals calculated from those limits.
- **Savings goals** — Link goals to wallets, plan savings, record transfers and track saved and spendable balances.
- **Smart alerts** — See budget warnings, low balances, savings milestones and planned transfers. Active alerts appear across pages, with dates and times. Customize them in Settings.
- **Insights** — Review monthly income, spending and category breakdowns.
- **Offline access** — Install the PWA on supported devices after an initial online visit.
- **Backups** — Export and restore your ledger as JSON.

## Getting started

You need Node.js 22.12 or newer and npm.

```bash
npm ci
npm run dev
```

Open the local address printed in the terminal.

To test the production build and offline features locally

```bash
npm test
npm run build
npm run preview -- --port 4174 --strictPort
```

Open `http://127.0.0.1:4174`. The service worker is enabled in the production build.

## Install on Android

Open [Aurex](https://zaz4mayor.github.io/Aurex/) in Chrome and choose **Install app** or **Add to Home screen**. You can also use the install button in Settings when your browser supports it.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` runs tests, builds Aurex and deploys it when changes are pushed to `main`.

1. Open the repository's **Settings → Pages**.
2. Set **Source** to **GitHub Actions**.
3. Push changes to `main`, or run **Deploy Aurex to GitHub Pages** from the Actions tab.

## Privacy and wallet connections

Your ledger is stored locally in your browser using IndexedDB. Different browsers and devices keep separate copies. Use **Settings → Export backup** and **Import backup** to move your data or keep a copy.

Aurex tracks wallet activity manually. It does not sign in to GoPay, ShopeePay or OVO, read their balances automatically, or move real money. Never enter a wallet PIN, password or OTP into Aurex.

## Technology

- JavaScript, HTML and CSS
- Vite for development and production builds
- Dexie and IndexedDB for local storage
- A web app manifest and service worker for PWA installation and offline caching
- Node.js test runner and GitHub Actions

## Credits

Created by **zaz4mayor** and **ChatGPT**.
