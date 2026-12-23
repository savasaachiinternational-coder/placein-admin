# PlaceIn Admin

Web console for PlaceIn, built with Next.js (App Router), React and TypeScript. Agencies and head office share one app; the signed-in account decides which screens appear.

## Getting started

```sh
npm ci
cp .env.example .env.local
npm run dev -- -p 3001
```

`NEXT_PUBLIC_API_URL` is the backend's base URL and defaults to `http://localhost:3000`. The command above uses port 3001 so the two don't clash.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run typecheck` | Check types |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |

## Structure

```text
src/
  app/          Routes and root layout
  features/     One folder per business area (properties, reels, billing, ...)
    console/    App shell, and the map from each view to its screen
  components/
    ui/         Basic building blocks, imported from "@/components/ui"
    shared/     Larger pieces used by several features
  hooks/        Data loading, URL state and page title
  lib/          API client, formatting, validation and helpers
  config/       Route table and sidebar navigation
  styles/       Stylesheets, loaded in order by globals.css
  types/        Shared types
docs/
  design/       Screen mockups for the agency and head-office portals
  specs/        Project and screen-plan PDFs
  reports/      Test reports
  notes/        Loose notes
```

`@/` points to `src/`.

## Adding a screen

1. Add the view and its path to `src/config/routes.ts`.
2. Create the screen in `src/features/<area>/`.
3. Render it for that view in `src/features/console/screen.tsx`.
4. Add a sidebar entry in `src/config/navigation.ts` if it needs one.
