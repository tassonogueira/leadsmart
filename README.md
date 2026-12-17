# LeadSmart

LeadSmart is a public, browser-only lead finder and lightweight CRM for Brazilian companies. It segments real companies by CNAE activity and territory, then lets you save and manage the leads you choose locally.

## Problem

Finding B2B prospects in Brazil often means buying stale lists or manually searching company registries. Brazil's Receita Federal publishes CNPJ company data as open data, but turning that registry into a practical shortlist still takes work. LeadSmart provides a focused search interface and a local pipeline for the companies you actually want to pursue.

## Features

- Search real companies by CNAE, state (UF), city, neighborhood, and active registration status.
- City suggestions from the IBGE public API.
- Validate a known CNPJ through BrasilAPI, including local check-digit validation before the request.
- Save leads without duplicates: one saved record per CNPJ.
- Local CRUD for saved leads: list, search, filter by status, edit status/notes/contact details, and delete.
- Export the currently filtered saved leads to CSV.
- Responsive English UI.
- No account, backend, API key, Firebase, or AI-generated sample leads.

## Stack

- React 19 + TypeScript
- Vite
- Tailwind CSS 4
- Lucide icons
- Vitest for unit tests
- Browser `localStorage` for saved leads

## Run locally

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

Quality checks:

```bash
npm test
npm run lint
npm run build
```

## Data sources

- **Discovery:** Casa dos Dados public CNPJ search endpoint, built on Receita Federal open CNPJ data: `POST https://api.casadosdados.com.br/v5/public/cnpj/pesquisa`.
- **CNPJ validation/detail:** BrasilAPI: `GET https://brasilapi.com.br/api/cnpj/v1/{cnpj}`.
- **Cities:** IBGE localities API.

No API key is required by this frontend. Public endpoints can still rate-limit, change, time out, or block browser requests. When discovery fails, LeadSmart shows the error and offers CNPJ validation as an honest fallback; it never invents companies to fill the results area.

## Limitations

- The public Casa dos Dados search returns at most about 20 companies per filter combination, even when the matching universe is larger. Narrow by city or neighborhood to inspect different slices.
- Contact fields may be missing or outdated in the public registry. Verify before outreach.
- Registry freshness follows the public source's latest Receita Federal data load; a recent closure or address change may not appear immediately.
- Saved leads exist only in the current browser profile. Clearing site data deletes them; export CSV for backup.
- This is not a bulk-data downloader and does not bypass paid-plan, login, rate-limit, or access controls.

## LGPD and responsible outreach

Company registry data is public, but that does not make every use automatically lawful or welcome. Personal data such as a named contact, email, or phone still requires a defensible lawful basis under Brazil's LGPD. Identify yourself clearly, explain why you are contacting the company, keep messages relevant, honor opt-outs immediately, and do not use LeadSmart for spam or profiling individuals.

## Security

This public version contains no `.env`, Firebase configuration, Gemini integration, API keys, private contacts, or user data. Do not commit secrets if you extend it; use a backend for any credentialed API.
