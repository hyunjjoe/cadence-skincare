# Cadence — Skincare Routine & Product Compatibility PWA

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fhyunjjoe%2Fcadence-skincare&project-name=cadence-skincare&repository-name=cadence-skincare)

A mobile-first **React Web (PWA)** built for iPhone & Android to track your overall AM/PM skincare routine (daily, weekly & monthly), scan products with your phone camera, check multi-ingredient compatibility, and sync to your own Google Drive & Google Calendar—at **\$0/month**.

> **100% Private by Design:** There is no shared database. Your shelf, product photos, schedule, and skin logs live in your own device's browser storage (`IndexedDB`), with optional backup to your own Google Drive and separate Google Calendar.

## Features
- **Today View (AM / PM):** Ordered skincare steps, nightly focus badge (e.g. *Tretinoin Night*, *Exfoliation Night*, *Barrier Recovery*), Moisturizer Sandwich buffering guide, daily skin check-in, and one-tap **Skip Actives** recovery override when skin feels irritated.
- **Weekly Planner:** Visual 7-day AM/PM grid with built-in templates (**Tretinoin Starter 2x/wk**, **Ramp-Up 3x/wk**, **Every Other Night**, **Classic Skin Cycling**, **Barrier Reset**) and full tap-to-edit control.
- **3-Layer Free Product Scanner ("Shelf"):**
  1. **Photo AI (Gemini API Free Tier):** Snap front label + optional back ingredients to extract brand, name, category, actives, and irritants into structured JSON.
  2. **Barcode Lookup (Open Beauty Facts):** 100% free & keyless retail INCI ingredient lookup.
  3. **Offline OCR (`Tesseract.js`):** 100% on-device ingredient label reader—works with zero API keys.
- **General Compatibility Engine ("Check"):** Evaluates all active interactions (retinoids, benzoyl peroxide, AHA/BHA, L-ascorbic acid, copper peptides, azelaic acid, hydroquinone, barrier stressors), weekly overload, and AM SPF guardrails—with **one-tap auto-fix buttons** and a live **Quick Pair Checker**.
- **Local-First + Google Drive Sync:** Saves instantly to `IndexedDB` on your phone and backs up/restores to `My Drive / SkincareTracker / cadence-data.json` using the minimal `drive.file` scope.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Running Tests & Build

```bash
npm test
npm run typecheck
npm run build
```

## Installing on Your iPhone (Free via Vercel)

1. Push this folder to GitHub and import it on [vercel.com](https://vercel.com) (Free Hobby tier gives you HTTPS, which iOS Safari requires for camera access and PWA installation).
2. Open your Vercel URL in **Safari** on iPhone.
3. Tap the **Share** button → **Add to Home Screen**.

## Free Setup Guides

### 1. Free Photo Recognition (Google AI Studio — No Credit Card)
1. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and sign in with a regular Google account.
2. Click **Create API Key** and copy it.
3. In the app, tap the **Settings (gear)** icon → paste the key into **Gemini API Key** → **Save** (or set `GEMINI_API_KEY` in Vercel Environment Variables).

### 2. Google Drive & Google Calendar Sync (Separate Calendar)
1. Go to [console.cloud.google.com](https://console.cloud.google.com) → create a free project → enable **Google Drive API** and **Google Calendar API**.
2. Under **APIs & Services → OAuth consent screen**, configure as External, add your Gmail as a Test User, and add scopes `https://www.googleapis.com/auth/drive.file` and `https://www.googleapis.com/auth/calendar.app.created`.
3. Under **Credentials → Create Credentials → OAuth client ID → Web application**, add your app origin (e.g., `http://localhost:3000` and your `https://<your-app>.vercel.app`) to **Authorized JavaScript origins**.
4. Copy the **Client ID** and paste it into **Settings → Google Drive & OAuth Setup**. You can also export a separate `.ics` calendar file anytime with zero OAuth setup!

### 3. iPhone Home Screen Widget
- Tap the **Phone (Widget)** icon in the top bar to open the compact `/widget` checklist view or copy a ready-made script for the free **Scriptable** iOS app to add a Home Screen widget showing today's AM/PM routine & amounts.
