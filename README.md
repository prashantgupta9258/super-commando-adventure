# Super Commando Adventure

A 2D side-scrolling action-adventure platformer and run-and-gun shooter combining classic platforming, fast-paced shooting, jetpack combat, heavy weapons, vehicles, and boss battles across 10 connected worlds.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Production Build

```bash
npm run lint
npm run build
npm run preview
```

The production bundle is generated in `dist/`.

## Deploy to Vercel via GitHub

1. Push this repository to GitHub (or connect it directly from the AI Studio GitHub button).
2. In [Vercel](https://vercel.com/new), click **Add New Project** and import your GitHub repository.
3. Vercel automatically detects the Vite configuration from `vercel.json`:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. No environment variables are required for this client-side game.
5. Click **Deploy**.
