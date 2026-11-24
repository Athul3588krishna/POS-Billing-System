# POS Billing System

An offline-first, configurable **Point of Sale (POS) & Tax Invoice Desktop Application** built with **Electron**, **React**, and **SQLite** (`node:sqlite`). Designed for retail and B2B stores with multi-region currency/tax presets, barcode scanning, dual print layouts (A4 & 80mm thermal), and role-based access control.

---

## Screenshots

### Login & Role Selection
![Login Screen](docs/screenshots/login.png)

### Owner Analytics Dashboard
![Owner Dashboard](docs/screenshots/dashboard.png)

### POS Invoice Entry (Barcode Scan & Cash Calculator)
![Invoice Entry](docs/screenshots/invoice-entry.png)

### Product & Inventory Management
![Product Management](docs/screenshots/products.png)

### Shop Settings, Country Presets & Owner 2FA
![Shop Settings](docs/screenshots/settings.png)

---

## Key Features
- **Offline Desktop Architecture**: Built on Electron with an embedded SQLite database (`node:sqlite`) and secure `contextBridge` IPC.
- **Role-Based Access Control (RBAC)**: Separate **Owner** and **Staff** workflows with salted `scrypt` password hashing, "Remember Me" persistence, and optional **Owner Login OTP (2FA) via Google Authenticator** (offline RFC 6238 TOTP with QR code setup).
- **Configurable Shop Profile**: Customize shop name, tagline, logo, address, country-based currency & tax presets (AED/VAT, INR/GST, USD, GBP, EUR, SAR, etc.), and toggleable B2B/warranty modules.
- **Fast POS Billing**:
  - USB Barcode / SKU quick-scan auto-add
  - Customer phone & name autocomplete
  - Single-select payment modes (`Cash`, `Cheque`, `Card`, `Bank Transfer`) with Cash Change Calculator
  - Atomic SQLite transactions for stock deduction and invoice voiding
- **Dual Print Formats**: In-app Print Preview and printing for both **A4 Tax Invoices** and **80mm Thermal Receipts**.
- **Reports & Data Safety**: Daily/Monthly reports, Low Stock alerts, CSV export, and 1-click SQLite Database Backup & Restore.

---

## Getting Started

### Prerequisites
- Node.js v22+

### Installation & Run
```bash
npm run install:all
npm run electron:start
```

### Development Mode (Hot Reload)
```bash
npm run electron:dev
```

### Build Windows Installer (`.exe`)
```bash
npm run electron:build
```

---

## Default Demo Credentials
*(Created automatically on first launch — change passwords in **Shop Settings** before production use)*
- **Owner:** `owner@pos.com` (or `owner`) / `owner123` *(supports optional **Google Authenticator** 6-digit OTP 2FA in Shop Settings)*
- **Staff:** `staff@pos.com` (or `staff`) / `staff123`

---

## Tech Stack
- **Desktop Runtime:** Electron 45
- **Database:** SQLite (`node:sqlite` `DatabaseSync`)
- **Frontend:** React 19, Vite 8, React Router (`HashRouter`), Lucide Icons
- **Packaging:** Electron Builder (Windows NSIS)

## Project Structure
- `electron/` — Main process, preload IPC bridge, SQLite schema/migrations, TOTP utility, and POS service layer
- `frontend/` — React UI for login, owner analytics, product inventory, invoice entry, reports, and shop settings
- `docs/screenshots/` — Application screenshots

## Author
- **Athul Krishna R** — [GitHub](https://github.com/Athul3588krishna)
