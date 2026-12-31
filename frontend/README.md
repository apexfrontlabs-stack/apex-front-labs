# ApexFrontLabs

Frontend storefront, custom backend services portal, buyer downloads vault, and private admin dashboard for **ApexFrontLabs**.

Runs standalone in **Demo Mode** (`localStorage` + `IndexedDB`) and switches to a Node.js/Express REST API when `VITE_API_URL` is configured. See [API_CONTRACT.md](./API_CONTRACT.md) for the complete backend endpoint contract.

## Quick Start

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Environment Variables

Copy `.env.example` to `.env` (only public `VITE_` variables belong here; never store secrets):

```env
VITE_API_URL=
VITE_WHATSAPP_NUMBER=
```

- **`VITE_API_URL`**: Optional. When empty, the app runs in demo mode using `localStorage` (`afl:v1:*`) and `IndexedDB` (`apexfrontlabs_files_v1`). When set, the app switches to the HTTP adapter, removes Demo Admin / Demo Buyer quick-login buttons and simulated checkout, keeps access tokens in memory only, and relies on server-verified webhooks before unlocking downloads.
- **`VITE_WHATSAPP_NUMBER`**: Optional. International digits only (for example `15551234567`). When set, displays the footer link **Chat on WhatsApp (Custom Backend Projects)**. Hidden when unset.

## Demo Accounts (Demo Mode Only)

- **Admin**: `admin@apexfrontlabs.com` (role: `ADMIN`)
- **Buyer**: `buyer@example.com` (role: `BUYER`)

> **Security notice**: Demo mode login, checkout, licenses, and client-side route guards are strictly for demonstration and are **not** secure. Connect a real backend via `VITE_API_URL` for production use.

## Fresh Store Seed Data

On first launch, `templates`, `bundles`, `orders`, `licenses`, and `leads` start empty. Only two records are seeded:
1. The default **Offer Strip** (`NEW LAUNCH` — 25% off with `LAUNCH25`).
2. The **`LAUNCH25`** coupon (25% off, active).

Use **Admin Dashboard → Overview → Reset Store Data** (demo mode only) to clear only ApexFrontLabs browser data (`afl:v1:*` + `apexfrontlabs_files_v1`) and restore those defaults.

## SPA Hosting Rewrite Rules

Because routing uses `BrowserRouter`, configure your host to fall back unknown paths to `index.html`:

**Vercel (`vercel.json`)**
```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

**Netlify (`public/_redirects`)**
```
/*  /index.html  200
```

**Nginx**
```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

## SEO & Social Crawlers Note

`SeoHead.jsx` dynamically updates `<title>`, `<meta name="description">`, `<meta name="keywords">`, and Open Graph tags per route and template. However, some social media link-preview crawlers do not execute client-side JavaScript. For dynamic rich link previews on `/templates/:slug`, add prerendering, edge HTML tag injection, or server-side rendering (SSR) when deploying in production.

## Assumptions

- **Starter environment compatibility**: This workspace ships with React 19, Vite 8, and Tailwind CSS 4 (`@tailwindcss/vite`). To keep installation and builds stable inside the runtime container, those installed major versions were kept while writing the entire app in plain JavaScript (`.js` / `.jsx`) with Tailwind class-based dark mode via `@custom-variant dark (&:where(.dark, .dark *));`.
- **External & uploaded screenshots**: Screenshots support drag-and-drop WebP/PNG/JPG uploads stored in IndexedDB (max 5 MB each, up to 10 images) as well as validated `https://` / `http://` external image URLs.
- **No lifetime free updates claim**: Template licenses grant access to the purchased release archive and setup documentation only.
- **Legal pages**: `/terms`, `/privacy`, `/refund-policy`, and `/license` are provided as clearly labeled starter drafts requiring legal review before launch.
