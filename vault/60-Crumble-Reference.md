---
type: reference
last_verified: 2026-12-12
tags: [reference, crumble, product, features, kafe]
---

# 60 — Crumble (`crumble.me`) Core Content & Kafe Adaptation

Back to [[00-Index]]

Reference breakdown of **[Crumble](https://crumble.me)** — a live, web-only / PWA social food & drink map — mapped to what we can adopt and customize for **Kafe**.

---

## 1. Core Concept & Philosophy
- **Tagline / Positioning:** "IMDb for food" — a personal & friends-first food/café map rather than a noisy public review board.
- **Delivery:** Web-only Progressive Web App (PWA) installable from the browser (no App Store / Play Store app required).
- **Monetization & Trust:** Free core features, ad-free, no algorithmic feed pushing sponsored spots.

---

## 2. Core Features & Content Structure

### A. Interactive Map & Pinning
- Search for a venue or drop a pin directly on the map.
- A single venue pin can hold **multiple visits, dishes, or drinks** over time (not just one flat review).

### B. Precision Dish / Drink Ratings
- **0–5 scale with 0.1-star precision** (e.g., `4.3` instead of coarse 1–5 whole stars).
- Rates **specific items** (dishes, drinks, pastries) rather than only giving the whole café/restaurant one generic score.

### C. Wishlist (Saved Places)
- Users heart/save spots they want to try (organized into folders or trips).
- **Auto-clear behavior:** Once you log a visit/review at a wishlisted spot, it automatically moves out of your "want to try" list into your visited log.

### D. Shared Friends Map
- Connect with friends or small groups (e.g., partners, close friends).
- Shared map overlays friends' pins and **filters out places you have already visited**, making it easy to answer *"Where should we go next?"*

### E. Explore Decks (Discovery)
- City-by-city swipeable/scrollable card decks surfacing trending spots, curated picks, and friends' recommendations.
- Cards show estimated travel time (walking, biking, driving) and a quick **Heart / Save** action to add to your wishlist.

### F. Specialty Tasting Journals (Coffee & Drinks)
- Optional modular add-ons that turn the map into a tasting journal for **Coffee, Matcha, Tea, Wine, Whisky, and Beer**.
- **Coffee Journal fields:** Beans, roaster, origin, brew method, and a **6-axis flavor profile** (*sweetness, acidity, bitterness, body, balance, aftertaste*).

### G. Lightweight Gamification
- **XP & Levels:** Earn XP for logging reviews (daily cap to prevent spam), weekly category challenges, and unlocking new cities/countries.

### H. Privacy & Auth
- Simple OAuth login, no public ad tracking, and automatic **EXIF GPS stripping** on uploaded photos.

---

## 3. How Kafe Can Match & Customize This

| Area | Crumble (`crumble.me`) | Kafe Custom Version |
| :--- | :--- | :--- |
| **Platform** | Web-only / PWA | Web-only Nuxt 4 + MapLibre GL 6 (optional PWA manifest later) |
| **Map Experience** | Standard map + Explore decks | Full-screen light-mode map with **Light / Streets / Bright / Satellite** layer switcher |
| **Pin Categories** | Restaurants + drink journals | **Cafés, Food Spots, Custom Locations** (`cafe`, `food`, `spot`, `other`) |
| **Saving & Lists** | Wishlist (auto-clears on review) | **All / Nearby / Saved** filters + personal saved list (`SavedPlace`) |
| **Sharing** | Friends-only shared map | **Public pins + direct user-to-user sharing** (`PlaceShare`) + shareable URLs |
| **Language** | English | **Bilingual English + Khmer (`en` / `km`)** with `Kantumruy Pro` |
| **Custom Additions** | Dish ratings + 6-axis coffee flavor chart | Optional **drink/coffee rating (0.1 precision)**, **vibe tags** (Wi-Fi, quiet, outlets, aesthetic), and **Cambodia/Phnom Penh neighborhood tags** |

---

## 4. Suggested Build Order for Kafe
1. **Persistent Pins & Saves:** Wire `Place` and `SavedPlace` in PostgreSQL (`app/api/prisma/schema.prisma`) + NestJS `places` module (see [[20-Cafe-Domain-Model]]).
2. **Pin Detail & Item Notes:** Add optional **0.1-precision rating** and **signature drink/dish note** per pin.
3. **Sharing:** Add `PlaceShare` (share with specific users) + shareable public pin URL.
4. **Explore / Filter Polish:** Add neighborhood/vibe tags and an **Unvisited by Me** filter on shared/public pins.
5. **PWA Support (Optional):** Add a web manifest in `app/web/` so users can "Add to Home Screen" on mobile browsers without needing an app store.
