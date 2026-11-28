# BoloBill frontend

React 19 + Vite + Tailwind CSS v4. Served by FastAPI at `/ui` after `npm run build`.

```bash
npm install
npm run dev      # http://localhost:5173/ui/ — proxies API routes to :8000
npm run build    # outputs to ../app/frontend_dist
npm run lint
npx react-doctor@latest --verbose   # health score; keep it at 100
```

## Layout

- `src/index.css` — design tokens (`:root` / `.dark`) exposed to Tailwind via `@theme inline`. Use `bg-surface`, `text-ink-2`, `border-line`, `bg-accent`, status tones — never raw colours.
- `src/lib/useQuery.js` — cached data fetching; `invalidate(prefix)` after mutations.
- `src/lib/motion.js` — `m` + shared easing/variants; `MotionProvider.jsx` wraps the app.
- `src/components/ui/` — primitives (Button, Card, Field, Badge, Table, Dialog, EmptyState, Skeleton).
- `src/pages/` — one route per file, lazy-loaded from `App.jsx`.

## Rules of the road

- One component per file; helpers live in `.js` modules.
- Animate `transform`/`opacity` only; honour reduced motion (handled globally).
- Status is icon + label, never colour alone. Numbers and dates go through `utils/format.js` (`Intl`).
- Stateful UI that a user might share lives in the URL (`useSearchParams`).
