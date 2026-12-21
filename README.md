# Aurex Mobile

A standalone installable Progressive Web App (PWA) version of Aurex. The website project is in a separate folder.

## Preview on this computer

```powershell
npm run build
npm run preview -- --port 4174 --strictPort
```

Open http://127.0.0.1:4174. Localhost and loopback are secure contexts for service workers. The production preview includes offline caching. The development server does not register the offline worker.

## Install on Android

Host the contents of `dist` on an HTTPS site. Open that address in Chrome on Android and choose **Install app** or **Add to Home screen**. Aurex also offers an install button in Settings where the browser supports it.

## GitHub Pages

In the repository settings, open **Pages** and set the deployment source to **GitHub Actions**. The included workflow builds, tests, and deploys Aurex when changes are pushed to `main`. You can also run it from the Actions tab.

A phone cannot reach this computer's loopback address. A plain HTTP LAN address generally cannot register a service worker. Use an HTTPS host for the full installable experience.

## Updating

After editing source files, run `npm run build` and publish the new `dist` folder. The build generates a versioned offline cache. The app needs an initial online visit before it can work offline.

## Data

Wallets and transactions are stored in the browser or installed app's local storage for that site. Export a JSON backup from the website and import it in the mobile version to transfer your ledger. The two copies do not sync automatically.

## Dependencies

This folder currently includes a copy of the existing website's required local dependencies because npm could not reach the registry during setup. On another computer, install them with `npm install` if needed. No Android SDK is required.

## Checks

```powershell
npm test
npm run build
```

Created by zaz4mayor and ChatGPT.
