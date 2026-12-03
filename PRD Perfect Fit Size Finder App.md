# PRD: Perfect Fit Size Finder App

**Version:** 1.0 | **Date:** November 11, 2026 | **Status:** Draft

## 1. Overview

Perfect Fit is a web and Android app that tells users the exact clothing size to buy from any online product link. Instead of trusting brand labels like S, M, L, the app compares the user's real body measurements (height, waist, chest and so on) against the garment's actual published measurements and recommends the best size, with a plain-language explanation.

## 2. Problem Statement

- Size labels (S, M, L) are inconsistent across brands, causing wrong purchases and returns.
- Users cannot easily compare their own body measurements with a garment's measurement chart.
- Existing size advisors are locked inside individual platforms and are not transparent about why a size is recommended.

## 3. Goals and Non-Goals

**Goals**

- Recommend the best size from a product link using real body-to-garment measurement matching.
- Explain every recommendation in plain language so users can verify the logic.
- Support all clothing types from launch: shirts, t-shirts, trousers, and other garments.
- Improve accuracy over time through feedback and a shared garment database.

**Non-Goals (v1)**

- Virtual try-on or 3D body scanning.
- Selling clothes or acting as a marketplace.
- Guaranteeing a perfect fit; the app gives a confidence level instead.

## 4. Target Users

- Online shoppers who frequently face size mismatches and returns.
- Shoppers buying for family members who want to save multiple profiles.
- Students and young professionals shopping across several brands.

## 5. Features

### 5.1 One-Time Body Measurement Entry

User enters body measurements once (height, weight optional, chest, waist, hip, shoulder width, sleeve length, inseam, neck as relevant). Measurements are saved and reused for every search. Includes a short guide on how to measure correctly.

### 5.2 Product Link Input

User pastes a product URL from a supported shopping site. The app identifies the garment type (shirt, t-shirt, trouser, etc.) and fetches the product page.

### 5.3 Garment Measurement Extraction (AI-Assisted)

The system extracts garment measurements (waist, length, chest, sleeve and so on) from the product page and size chart, including messy or unstructured text. AI is used for parsing; if measurements are not published, the app says so.

### 5.4 Size Matching Engine

Plain rule-based comparison of body measurements against each available size's garment measurements, adjusted for garment type and fit preference. Returns the best size and the runner-up.

### 5.5 Explainable Recommendation

Every result includes a plain-language reason, for example: "Size 32, because your waist is 81 cm and this trouser measures 84 cm flat, giving about 3 cm of comfortable room." Shows the numbers used for transparency.

### 5.6 Fit Preference Setting

User chooses slim, regular or loose. The matching engine adjusts the allowed ease (extra room) accordingly. Preference can be set globally and overridden per search.

### 5.7 Confidence Indicator

Each recommendation shows High, Medium or Low confidence. Low confidence is shown when garment data is missing, estimated, or conflicting. The app never guesses silently.

### 5.8 Multiple Profiles

User can create profiles for other people (family, friends), each with its own measurements and fit preference. User picks a profile before running a search and can edit or delete profiles.

### 5.9 Post-Purchase Feedback

After a set period, the app asks whether the recommended size fit (too small, perfect, too large). Feedback is stored per profile and per brand and used to refine future recommendations.

### 5.10 Shared Garment Database

Extracted garment measurements are cached in a shared database so repeated products load instantly and accuracy improves as more users search. This becomes the app's long-term data advantage.

### 5.11 Search History

User can revisit past searches and recommendations per profile.

## 6. User Flow

1. Sign up or log in.
2. Enter body measurements and fit preference (one time).
3. Optionally add extra profiles.
4. Select a profile and paste a product link.
5. App fetches and parses garment data.
6. App shows recommended size, explanation and confidence.
7. After purchase, user gives fit feedback.

## 7. Platforms

- Mobile-friendly web app (first release for fast testing).
- Android app (Flutter or React Native).

## 8. Proposed Tech Stack (Free Tier)

- **Web frontend:** Next.js, Tailwind CSS, hosted on Vercel.
- **Android:** Flutter (Dart) or React Native with Expo.
- **Backend:** FastAPI (Python) on Render, or Next.js API routes.
- **Database and Auth:** Supabase (Postgres + authentication).
- **Scraping:** Playwright, BeautifulSoup.
- **AI parsing:** Google Gemini API (free tier).
- **Notifications:** Firebase Cloud Messaging.

## 9. Success Metrics

- Percentage of recommendations rated "perfect fit" in feedback (target: 80% or higher).
- Percentage of product links successfully parsed.
- Repeat usage: searches per user per month.
- Reduction in self-reported returns due to size.

## 10. Risks and Mitigations

- **Missing garment measurements:** show low confidence, allow manual entry, and grow the shared database.
- **Scraping blocks and legal limits:** respect site terms, cache results, support manual size-chart entry as a fallback.
- **Fit is subjective:** fit preferences and feedback loop.
- **Competition from platform size advisors:** differentiate with transparency, cross-site support and multiple profiles.
- **Low retention (occasional shopping):** profiles for family, history, and feedback reminders.

## 11. Validation Plan

Before full build, test manually with 10 to 20 friends using a form or spreadsheet: collect measurements and a product link, compute the size by hand, and check whether the size fit after ordering.

## 12. Release Phases

- **Phase 1 (MVP):** Features 5.1 to 5.5, 5.7 on web.
- **Phase 2:** 5.6, 5.8, 5.11 and Android app.
- **Phase 3:** 5.9, 5.10 and accuracy improvements.

## 13. Open Questions

- Which shopping sites are supported first?
- Which exact body measurements are mandatory versus optional per garment type?
- How will the app handle sites that publish no garment measurements?
