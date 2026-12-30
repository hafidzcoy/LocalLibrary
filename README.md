# PustakaLoka — Offline Library Management App (PWA)

PustakaLoka is a modern, minimalist, offline-first Progressive Web App (PWA) for managing small-to-medium libraries from a smartphone, tablet, or desktop. The interface is written in **Indonesian** with a calming sage-green palette and full **Light / Dark mode** support.

All data is stored locally in the browser (`localStorage`), with a Service Worker precaching assets so the application works without an internet connection once installed or loaded.

---

## Features

- **Offline-First PWA**: Installable on Android, iOS (guided Add to Home Screen instructions), and desktop via `vite-plugin-pwa`, with offline asset caching and a subtle offline connectivity banner.
- **Book Catalog Management**: Add, edit, delete, search, and filter books by category and availability. Tracks barcode/QR code, ISBN, publisher, publication year, rack location, and copy counts. Includes camera ISBN scanning inside the book form and printable barcode/QR book labels (single or batch).
- **Barcode & QR Circulation (`Pindai`)**:
  - **Borrow (`Pinjam Buku`)**: Scan a member card and book barcode/QR code (or search/type manually) to record loans with custom due dates and optional notes.
  - **Return (`Kembalikan Buku`)**: Scan a book barcode/QR code or return directly from the active loans list, with automatic late-day and optional late-fee calculation.
  - Supports smartphone rear/front cameras via `html5-qrcode`, USB/Bluetooth hardware barcode scanners, and gentle Web Audio scan chimes.
- **Member Registry & Printable Member Cards (`Anggota`)**: Register members with auto-generated unique IDs (e.g. `ANG-2026-001`), track active loan counts and validity dates, and print standard **CR80 (85.6 × 54 mm)** member cards—individually or in bulk—featuring the custom library logo, library name, unique ID, **Code128 barcode**, and **QR code**.
- **Due-Date & Overdue Notifications**: Real-time alerts for loans that are overdue, due today, or approaching their due date (configurable reminder window). Includes an in-app notification drawer with one-tap **Tandai Kembali** (return), **Perpanjang** (renew), dismiss for today, and optional browser notification permission.
- **Monthly Borrowing Reports (`Laporan`)**: Month-by-month summary cards, a 6-month borrowing vs. return trend chart (`recharts`), top borrowed books, filterable transaction ledger, **CSV export**, and print-ready monthly report letterhead.
- **Custom Branding & Settings (`Pengaturan`)**:
  - Customize library name, tagline, address, and librarian name.
  - Upload a custom logo image (resized locally in-browser) or choose from 5 built-in icon presets, with a live member card preview.
  - Configure default loan duration, reminder window, max books per member, card validity period, optional daily late fee (Rupiah), and scan chime sound.
  - Toggle **Light / Dark Mode**.
  - **Backup & Restore**: Export/import all data as a JSON file, reload sample data, or clear all records.

---

## Tech Stack

- **Framework**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) with `@custom-variant dark`
- **PWA / Offline**: `vite-plugin-pwa` (Workbox service worker + Web App Manifest)
- **Scanning & Codes**: `html5-qrcode`, `jsbarcode` (Code128 SVG), `qrcode`
- **Charts & Dates**: `recharts`, `date-fns` (Indonesian locale)
- **Icons**: `lucide-react`

---

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation & Local Development

```bash
npm install
npm run dev
```

The dev server starts on `http://localhost:3000` (exposed on `0.0.0.0` for easy testing on smartphones over the same local network).

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port 3000 |
| `npm run build` | Build the production bundle and generate the PWA service worker & manifest |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run clean` | Remove build output (`dist`) |

> **Note on camera scanning:** Mobile browsers require **HTTPS** (or `localhost`) to grant camera permissions for QR/barcode scanning.

---

## Project Structure

```text
public/
  icon.svg                 # Vector app icon
  pwa-192x192.png          # Standard PWA icon (192×192)
  pwa-512x512.png          # Standard PWA icon (512×512)
  pwa-maskable-512x512.png # Maskable PWA icon with safe zone padding
  apple-touch-icon.png     # iOS home screen icon (180×180)
src/
  assets/images/           # Local UI image assets (copied to dist on build)
  components/              # Reusable UI (BarcodeSvg, QrCodeImage, CameraScanner,
                           #   MemberCard, BookLabelModal, LibraryLogo,
                           #   NotificationDrawer, OfflineBanner, PWAInstallButton)
  hooks/                   # LibraryProvider store, PWA install hook, online status hook
  types/                   # TypeScript interfaces for books, members, loans, settings
  utils/                   # localStorage persistence, sample seed data, date & sound utils
  views/                   # DashboardView, BooksView, ScanView, MembersView,
                           #   ReportsView, SettingsView
  App.tsx                  # Responsive shell (desktop sidebar + mobile bottom tab bar)
  index.css                # Tailwind v4 theme, dark mode variant, and @media print rules
  main.tsx                 # App entry point and PWA service worker registration
index.html                 # HTML entry, metadata, fonts, and flash-free dark mode script
vite.config.ts             # Vite + Tailwind + VitePWA configuration
```

---

## Data Storage & Backup

PustakaLoka intentionally runs without a backend server or external database:

- All records (books, members, loans, custom logo, settings, and dismissed alerts) live in `localStorage` under `pustakaloka_data_v1`.
- Theme preference is stored under `pustakaloka_theme`.
- On first launch, realistic Indonesian sample data is seeded so you can explore dashboards, alerts, and reports right away.
- Regularly export a **JSON backup** from **Pengaturan → Cadangan Data Lokal** before clearing browser data or switching devices.

---

## Android APK Build (Capacitor + GitHub Actions)

This repository is preconfigured with **Capacitor** (`capacitor.config.ts`) and an automated **GitHub Actions** workflow (`.github/workflows/build-apk.yml`):

- **App ID**: `com.pustakaloka.app`
- **App Name**: `PustakaLoka`
- **Web Output Directory**: `dist`
- **Camera & Export Support**: Uses `androidScheme: 'https'` for WebView camera access, injects `android.permission.CAMERA` (plus optional legacy storage permissions) into `AndroidManifest.xml`, and exports CSV/JSON via `@capacitor/filesystem` + `@capacitor/share` when running natively.

### Automated Build on GitHub

Push your code to `main` or `master` (or trigger **Actions → Build Android APK → Run workflow** manually). GitHub Actions will:

1. Build the web app (`npm run build`) with Node.js 24.
2. Add and sync the Android project via Capacitor (`npx cap add android && npx cap sync android`).
3. Patch `AndroidManifest.xml` with camera and storage permissions.
4. Compile `app-debug.apk` with Java 21 (`./gradlew assembleDebug`).
5. Upload **`PustakaLoka-debug-apk`** under workflow **Artifacts**.

### Local Capacitor Commands

```bash
npm run cap:sync     # Build web app and sync to android/
npm run cap:android  # Open android/ project in Android Studio
```

---

## License

This project is open for personal and educational use. Feel free to add your preferred license file (such as MIT) before publishing your repository.
