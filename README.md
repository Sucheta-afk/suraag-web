# 🪕 SoundLink — Professional Network for Indian Musicians & Artists

> **A LinkedIn Clone Tailored for Indian Classical, Semi-Classical, Bollywood Playback, Ghazal, Sufi & Indo-Western Fusion Artists.**

SoundLink connects Indian musicians, vocalists, accompanists, session players, and Sabha organizers with a sophisticated **Golden Yellow & Warm Espresso Brown** aesthetic.

---

## 🚀 Live Demo & Development Server
The application is running live at:
- **Local:** [http://localhost:3000](http://localhost:3000)

---

## 🎨 Golden Yellow & Warm Brown Design Theme
- **Backgrounds:** Deep rich warm espresso & teakwood tones (`#0e0b08`, `#17120d`, `#1e1812`) replacing cold bluish slates.
- **Accents:** Golden yellow, honey amber, and antique bronze (`#f59e0b`, `#fbbf24`, `#d97706`, `#d4af37`).
- **Cards & Surfaces:** Subtle warm borders (`#32291e`), golden glow highlights (`glow-gold`), and warm creamy ivory typography (`#f2ebe1`, `#c5b096`).
- **Status Badges:** Emerald green for "Open for Concerts / Takes" (giving a royal Indian emerald-and-gold aesthetic).

---

## 🪕 Indian Music Context & Features

### 1. Authentic Indian Musician Personas
- **Aavya Sharma** (Kirana Gharana Classical & Bollywood Playback Vocalist — Mumbai)
- **Rohan Kulkarni** (Farrukhabad & Punjab Gharana Tabla Virtuoso — Pune)
- **Ananya Iyer** (AIR 'A' Grade Carnatic Violinist & Gamaka Specialist — Chennai)
- **Kabir Mehta** (Imdadkhani Gharana Sitarist & Indo-Fusion Producer — Bengaluru / Delhi)
- **Vikram Sengupta** (Bansuri Maestro & Film Score Composer — Kolkata / Mumbai)
- **Meera Nair** (Mridangam Artist & Konnakol Specialist — Bengaluru)

### 2. Tailored Indian Music Instruments & Traditions
- **Instruments:** Sitar, Tabla, Bansuri (Bamboo Flute), Harmonium, Carnatic Violin, Mridangam, Tanpura, Dholak, Sarangi, Saraswati Veena, Konnakol.
- **Traditions:** Hindustani Classical, Carnatic Classical, Sufi, Ghazal, Bollywood Playback, Semi-Classical, Thumri, Indo-Fusion, Devotional / Bhajan.
- **Pricing & Remuneration:** Displayed authentically in Indian Rupees (**₹**) across gig listings, artist cards, and proposals (e.g. `₹40,000 - ₹85,000 / concert`).

### 3. Procedural Indian Classical Audio Synthesizer
- Built-in Web Audio API engine plays:
  - **Tanpura Drone:** Resonant 4-string drone in traditional C# *Sa* (Pa - Sa - Sa - Kharaj Sa) with rich acoustic harmonics.
  - **Raga Melodies:** Sitar & Bansuri microtonal meend pitch glides in *Raag Yaman* and *Raag Bhairavi*.
  - **Tabla Percussion:** Resonant *Bayah* bass pitch-drops paired with crisp *Dayah* treble strokes in *Keherwa* and *Teentaal*!
  - Also supports user-uploaded `.mp3` and `.wav` bandishes/recordings.

### 4. Indian Gigs & Baithaks Board
- Classical Baithaks at NCPA & Saptak
- Chennai Margazhi Season Sabha Kacheris
- Bollywood OTT Period Drama tracking takes in Mumbai
- High-profile royal wedding Sangeet orchestras in Udaipur
- Multi-city Classical Fusion tours

## Public artist profiles and social previews

Public portfolios use the reusable root-level route `/<username>`, where `username` is the canonical lowercase MongoDB username. Artist cards and profile-sharing links use that same username. `/artist/:slug` remains supported as an alternate route. The React app calls its Vercel API function at `/api/public/artists/:slug`; that function reads the existing MongoDB Atlas `users` collection and returns only explicitly published profiles (`profileData.portfolioCreationConsent: true` and `profileData.portfolioVisibility: "public"`). Missing or unpublished profiles return 404; database failures return 503. Registration alone does not publish a profile.

Add `MONGODB_URI` and, if needed, `MONGODB_DATABASE` to the Vercel project environment variables for the deployments that serve the app. `MONGODB_DATABASE` defaults to `musician_app`. Keep the Atlas connection string server-side; do not prefix it with `VITE_`. Ensure the Atlas network access policy allows connections from the Vercel functions.

Social crawlers receive server-rendered Open Graph and Twitter metadata fetched from MongoDB Atlas, including the artist name, bio, and profile photo. Human visitors receive the existing React artist portfolio design. Requests and responses use `no-store`, so profile changes and newly published profiles are reflected without a GitHub commit or Vercel deployment. Social networks may still cache previews independently; use their URL inspection/rescrape tools after changing a profile.

Vercel sends `/:username` and `/artist/:slug` to the metadata function only for known social crawler user agents; normal visitors receive the SPA and the existing dynamic portfolio component. `vercel.json` disables caching for HTML and API responses; fingerprinted Vite assets remain immutable.

## Founding artist migration

The home page displays all 30 founding artist cards. The migration imports the 28 profiles marked for import from `src/data/mockData.js`; two already-public MongoDB profiles are included for the cards but are not re-imported. Imported profiles follow the `mockdata:<source-id>` identity convention, use reserved `@profiles.suraag.invalid` addresses, and store extended artist details under `profileData`.

Configure `MONGODB_URI` and `MONGODB_DATABASE` in `.env`; the database name defaults to `musician_app`. Run a read-only collision check before importing:

```sh
npm run migrate:founding-artists -- --dry-run
```

The dry run checks existing identities/usernames and reports every insert, skip, or rejection without writing. To import the profiles while leaving them unpublished:

```sh
npm run migrate:founding-artists
```

Profiles with `portfolioConsent.approved: true` are published during import. The explicit `--publish-approved` option sets publication flags on all newly inserted records and verified existing imports; use it only after confirming approval for the entire founding-artist batch. Review its dry run first:

```sh
npm run migrate:founding-artists -- --dry-run --publish-approved
npm run migrate:founding-artists -- --publish-approved
```

The migration does not create collections or indexes. Existing records are changed only when their importer identity and source markers match; only publication flags and a missing username are updated. Only contact and social values named in each profile's explicit `contact.publicDetails` permissions are retained. The Vercel public artist endpoint is `GET /api/public/artists/:slug`.
