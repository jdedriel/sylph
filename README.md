# Sylph

A fluid, minimalist, offline-first personal financial workspace. Wallets, income and expenses, itemized purchases, adaptive budgets, savings goals, debts, loans, forecasting and analytics, all in one place, all on your device.

- **Offline-first:** a service worker caches the app; data is stored in IndexedDB on your device. No account, no server, no tracking.
- **Adapts to you:** salaried, allowance, freelance, irregular income or limited funds. "Safe to spend" looks ahead to your next payday, or a rolling window if you have none.
- **Installable:** works as a PWA on iPhone and Android.
- **No build step:** plain HTML, CSS and JavaScript.

## Run locally

```bash
python3 -m http.server 8000   # or: npx serve
# open http://localhost:8000
```

## Publish to GitHub

```bash
cd sylph
git init
git add .
git commit -m "Sylph: initial release"
git branch -M main
git remote add origin https://github.com/<your-username>/sylph.git
git push -u origin main
```

(Create an empty repo named `sylph` on github.com first.)

## Deploy on Vercel

1. Go to vercel.com, then **Add New, Project**, and import the `sylph` repo.
2. Framework Preset: **Other**. Leave Build Command and Output Directory empty.
3. Click **Deploy**. You get a link like `https://sylph.vercel.app`. Every `git push` redeploys automatically.

## Install on your phone

- **iPhone (Safari):** open your Vercel link, tap **Share**, then **Add to Home Screen**.
- **Android (Chrome):** open the link, tap the menu, then **Install app** (or use Settings, Install in Sylph).

After the first load it works with no internet.

## Your data

Data lives only in the browser on that device. Use **Settings, Download backup** regularly, and **Restore from backup** to move to a new phone. Clearing browser data or deleting the app erases it.

## Shipping updates

Edit the files, bump `CACHE` in `sw.js` (for example `sylph-v2`), then push. Installed apps pick up the new version on the next launch.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | App shell |
| `styles.css` | Theme (blue, green, red, silver; dark and light) |
| `app.js` | All app logic |
| `sw.js` | Offline service worker |
| `manifest.webmanifest` | Install metadata |
| `vercel.json` | Headers and caching for Vercel |
| `icons/` | App icons |
