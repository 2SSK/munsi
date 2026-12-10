<div align="center">

<img src="src/assets/images/icon.png" width="88" alt="Munsi icon" />

# Munsi

**Your money, your khata and your hisaab, in one quiet app.**

English · हिन्दी

[![Release](https://img.shields.io/github/v/release/2SSK/munsi?style=flat-square&color=2a6fdb)](https://github.com/2SSK/munsi/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/2SSK/munsi/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/2SSK/munsi/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue?style=flat-square)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Android-3ddc84?style=flat-square)

[**Download the APK**](https://github.com/2SSK/munsi/releases/latest) · [User guide](docs/user-guide.md) · [Development](docs/development.md)

<br />

<img src="docs/screenshots/personal.png" width="200" alt="Personal: monthly totals and transactions" />&nbsp;
<img src="docs/screenshots/people.png" width="200" alt="People: lend and borrow khata" />&nbsp;
<img src="docs/screenshots/hisaab.png" width="200" alt="Hisaab: income sources" />&nbsp;
<img src="docs/screenshots/stats.png" width="200" alt="Stats: spending by category" />

</div>

<br />

## Why Munsi

A *munsi* (मुंशी) is the clerk who keeps the books. This app does that job:
day-to-day spending, money lent to and borrowed from people, and income from a
job or a side business, kept in one place instead of three apps and a notebook.

## Features

- **Personal.** Expenses, income and transfers between your own accounts. Categories with subcategories, receipt photos, search and monthly totals.
- **People.** A lend/borrow khata for each person with a running balance, monthly interest, call and WhatsApp reminders, and a PDF statement.
- **Hisaab.** Income sources such as a salary or a business, with in/out records and PDF statements.
- **Stats.** Spending by category, month-over-month changes, cash flow, top payees and net worth.
- **Yours to keep.** JSON backup and restore, Excel export and import, an optional passcode lock, and light and dark themes.

Data opens instantly from an on-device cache and syncs to your account in the
background. Every change shows immediately and rolls back if the save fails.

<div align="center">
<img src="docs/screenshots/demo.gif" width="260" alt="Adding an expense, then checking Insights" />
<br />
<sub>Add an expense in a few taps, and see it in Insights right away.</sub>
</div>

## Install

1. Open the [latest release](https://github.com/2SSK/munsi/releases/latest) on your Android phone and download `munsi-<version>.apk`.
2. Open the file and allow **Install unknown apps** for your browser when asked.
3. Sign in with Google.

New releases install over the old one and keep your data.

## Built with

| | |
|---|---|
| App | [Expo](https://expo.dev) SDK 54 · React Native 0.81 (New Architecture, Hermes) · Expo Router |
| UI | NativeWind 4 · Inter + JetBrains Mono · Tokyo Night palette |
| State | Zustand, with optimistic writes and a per-user cache |
| Backend | [Supabase](https://supabase.com): Postgres with row-level security, Auth (Google, PKCE), Storage |
| Language | TypeScript (strict) · i18next (en, hi) |
| Quality | Jest (900+ tests) · GitHub Actions · EAS Build |

## Development

```bash
npm install
cp .env.example .env      # Supabase URL + anon key
npm start                 # then open the Munsi dev client
npm run validate          # type-check + tests
```

Architecture, environment variables, builds, releases and database notes are
in **[docs/development.md](docs/development.md)**.

## License

[Apache License 2.0](LICENSE)
