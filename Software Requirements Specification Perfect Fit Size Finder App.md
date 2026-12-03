# Software Requirements Specification: Perfect Fit Size Finder App

**Version:** 1.0 | **Date:** November 11, 2026 | **Status:** Draft

## 1. Introduction

### 1.1 Purpose

This document specifies the functional and non-functional requirements for Perfect Fit, a web and Android application that recommends the best clothing size from a product link by matching a user's body measurements against the garment's actual measurements.

### 1.2 Scope

The system lets users save body measurements once, create profiles for other people, paste a product URL, and receive a size recommendation with a plain-language explanation and confidence level. It supports all clothing types, including shirts, t-shirts and trousers. It does not sell clothing or provide virtual try-on.

### 1.3 Definitions

- **Body measurements:** user's real dimensions such as height, chest, waist, hip, shoulder, sleeve length, inseam.
- **Garment measurements:** the actual dimensions of a clothing item as published by the brand.
- **Ease:** extra room between the body and the garment.
- **Profile:** a saved set of body measurements and fit preference for one person.
- **Confidence:** High, Medium or Low rating of a recommendation's reliability.

## 2. Overall Description

### 2.1 Product Perspective

A client-server system: web and Android clients talk to a backend API that fetches and parses product pages, runs the matching engine, and stores data in a cloud database.

### 2.2 User Classes

- **Registered user:** manages own profile, other profiles, searches and feedback.
- **Admin (internal):** monitors parsing failures and manages the shared garment database.

### 2.3 Operating Environment

- Modern mobile and desktop browsers.
- Android 8.0 and above.
- Backend on a free-tier cloud host with Supabase Postgres.

### 2.4 Assumptions and Dependencies

- Product pages are publicly accessible.
- Many brands publish garment measurements; where they do not, confidence is reduced.
- Third-party services (Gemini API, Supabase, Render, Vercel) remain available on free tiers.

## 3. Functional Requirements

### 3.1 Account Management

- FR-1: The system shall allow users to register and log in with email and password or Google sign-in.
- FR-2: The system shall allow users to log out and delete their account and all data.

### 3.2 Body Measurements

- FR-3: The system shall let the user enter body measurements once and save them.
- FR-4: The system shall provide on-screen guidance on how to measure each body dimension.
- FR-5: The system shall validate measurements against realistic ranges and reject invalid values.
- FR-6: The system shall allow users to edit measurements at any time.

### 3.3 Multiple Profiles

- FR-7: The system shall allow a user to create, rename, edit and delete additional profiles for other people.
- FR-8: Each profile shall hold its own body measurements and fit preference.
- FR-9: The system shall require the user to select a profile before running a search.

### 3.4 Product Link Processing

- FR-10: The system shall accept a product URL from the user.
- FR-11: The system shall detect the garment type (shirt, t-shirt, trouser, etc.) from the page.
- FR-12: The system shall fetch the product page and size chart.
- FR-13: If the page cannot be fetched or parsed, the system shall show a clear error and offer manual size-chart entry.

### 3.5 Garment Measurement Extraction

- FR-14: The system shall extract garment measurements per available size from the product page.
- FR-15: The system shall use an AI model to parse unstructured or messy size information.
- FR-16: The system shall normalise units (cm and inches) to a single internal unit.
- FR-17: If garment measurements are not published, the system shall flag this and lower the confidence level.

### 3.6 Size Matching

- FR-18: The system shall compare the selected profile's body measurements with each size's garment measurements using garment-type-specific rules.
- FR-19: The system shall apply ease based on the fit preference (slim, regular, loose).
- FR-20: The system shall return the best-matching size and the next-best alternative.
- FR-21: The matching logic shall be deterministic rule-based code, not dependent on an AI model.

### 3.7 Explainable Recommendation

- FR-22: The system shall present a plain-language explanation showing the body and garment numbers used.
- FR-23: The system shall show the difference (ease) for each key measurement.

### 3.8 Fit Preference

- FR-24: The user shall be able to set slim, regular or loose as a default per profile.
- FR-25: The user shall be able to override fit preference for a single search.

### 3.9 Confidence Indicator

- FR-26: Every recommendation shall display a High, Medium or Low confidence label with a short reason.
- FR-27: The system shall never present a recommendation without a confidence label.

### 3.10 Post-Purchase Feedback

- FR-28: The system shall send a reminder asking whether the recommended size fit.
- FR-29: The user shall be able to answer too small, perfect or too large.
- FR-30: The system shall store feedback per profile, brand and garment type and use it to adjust future recommendations.

### 3.11 Shared Garment Database

- FR-31: The system shall cache extracted garment measurements keyed by product URL.
- FR-32: The system shall reuse cached data for repeated products and refresh it periodically.
- FR-33: Cached garment data shall not contain any personal user information.

### 3.12 Search History

- FR-34: The system shall store past searches and results per profile and let the user view and delete them.

## 4. External Interface Requirements

### 4.1 User Interface

- Mobile-first responsive design.
- Clear onboarding for measurement entry.
- Result screen showing size, explanation, confidence and alternative size.

### 4.2 Software Interfaces

- Supabase (database and authentication).
- Google Gemini API (measurement extraction).
- Firebase Cloud Messaging (feedback reminders).
- Target shopping websites (read-only page fetching).

### 4.3 Communication Interfaces

- HTTPS REST API between clients and backend, using JSON.

## 5. Non-Functional Requirements

### 5.1 Performance

- NFR-1: A cached product shall return a result in under 3 seconds.
- NFR-2: An uncached product shall return a result in under 15 seconds in most cases.

### 5.2 Accuracy

- NFR-3: Target at least 80% of recommendations rated as a good fit in user feedback.

### 5.3 Security and Privacy

- NFR-4: All traffic shall use HTTPS.
- NFR-5: Body measurements are personal data and shall be accessible only to the owning user, enforced by row-level security.
- NFR-6: Users shall be able to export and delete their data.
- NFR-7: Passwords shall be handled by the authentication provider and never stored in plain text.

### 5.4 Reliability and Availability

- NFR-8: The system shall degrade gracefully, showing manual entry options when scraping or AI parsing fails.

### 5.5 Usability

- NFR-9: A new user shall be able to enter measurements and get a first recommendation within 3 minutes.

### 5.6 Maintainability

- NFR-10: Site-specific parsers shall be modular so new shopping sites can be added without changing the matching engine.

### 5.7 Legal and Compliance

- NFR-11: The system shall respect the terms and robots rules of supported sites and prefer caching over repeated fetching.

## 6. System Architecture Summary

Client (Next.js web or Flutter Android) calls the FastAPI backend. The backend fetches the page using Playwright or BeautifulSoup, extracts measurements using Gemini, runs the rule-based size matcher, generates the explanation, and reads and writes to Supabase Postgres.

## 7. Data Requirements

- **Users:** id, email, created date.
- **Profiles:** id, user id, name, body measurements, default fit preference.
- **Garments:** id, product URL, brand, garment type, per-size measurements, last updated.
- **Searches:** id, profile id, garment id, recommended size, confidence, explanation, date.
- **Feedback:** id, search id, fit result, date.

## 8. Constraints

- Must run on free-tier services during early development.
- Free AI tier rate limits require caching and batching.
- Android distribution may initially be via direct APK to avoid store fees.

## 9. Acceptance Criteria

- A user can save measurements, create a second profile, paste a supported product link and receive a size, explanation and confidence.
- Unparseable links produce a helpful error and manual entry option.
- Feedback submitted by users is stored and linked to the correct profile and brand.

## 10. Future Enhancements

- Browser extension that shows the recommended size directly on shopping sites.
- iOS app.
- Brand-level fit learning from aggregated feedback.
- Support for footwear and accessories.
