# MeetWise Technical Design Document

**Version:** 1.0
**Date:** 2024-03-30

## 1. Introduction

This document outlines the technical design and architecture of the MeetWise application. It details the technologies used, component structure, data flow, state management, and key service implementations.

## 2. Architecture Overview

MeetWise is a client-side single-page application (SPA) built with React (using Vite and TypeScript). It relies heavily on browser capabilities for storage (IndexedDB) and cryptography (Web Crypto API). Data persistence and state management are handled locally within the browser. Integration with Google services (Calendar and Gmail) occurs directly from the client after user authentication via Google OAuth.

## 3. Technology Stack

- **Frontend Framework:** React 18.x with TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui (built on Radix UI primitives)
- **State Management:** Zustand (with `persist` middleware for IndexedDB integration via `db.ts`)
- **Data Storage (Client-Side):** IndexedDB (managed via Dexie.js in `db.ts`)
- **Client-Side Encryption:** Web Crypto API (AES-GCM, PBKDF2) implemented in `encryption.ts`
- **Drag & Drop:** `@hello-pangea/dnd`
- **Charting/Visualization:** Recharts (implicitly used by components like `WeeklyMeetingLoad`)
- **Linting/Formatting:** ESLint, Prettier
- **Google Integration:** Google API Client Library for JavaScript (gapi), Google Identity Services (gis)

## 4. Project Structure

```
.
├── README.md
├── CONTRIBUTING.md
├── LICENSE
├── app-script/
│   └── calendar-export-sample.js
├── dist/
│   ├── index.html
│   └── assets/
├── docs/
│   ├── requirements.md
│   └── technical-design.md
├── scripts/
│   └── generateMockData.ts
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── services/
│   ├── stores/
│   ├── styles/
│   ├── types/
│   └── utils/
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
└── postcss.config.js
```

## 5. Core Components & Services

### 5.1 `App.tsx`

- Main application shell.
- Initializes Google API service and Zustand store (`initializeStore`).
- Handles top-level state for active tab (Review, Rate, Plan).
- Renders `Header` and the currently active tab component (`Review`, `Rate`, or `Plan`).
- Manages loading state during initialization.

### 5.2 `settingsStore.ts` (Zustand Store)

- Central hub for application state.
- Holds `meetings`, `targetHours`, `meetingRatings`, `meetingComments`, `meetingStatus`, `weeklyPriorities`, etc.
- Provides actions to modify state (e.g., `setMeetings`, `setMeetingRating`, `setMeetingStatus`, `updateMeetings`).
- Uses `persist` middleware to automatically save/load state to/from IndexedDB via `db.ts`.
- Handles initialization (`initializeStore`) by loading all data from `db.ts`.
- Contains logic for updating meeting ranks based on drag-and-drop.

### 5.3 `db.ts` (Dexie Wrapper)

- Abstraction layer over IndexedDB using Dexie.js.
- Defines database schema with tables for `meetings`, `settings`, `meetingRatings`, etc.
- **Crucially, interacts with `EncryptionManager` to encrypt data before writing to IndexedDB and decrypt after reading.**
- Provides methods for CRUD operations on all stored data types (e.g., `setMeeting`, `getMeeting`, `getAllMeetings`, `setSetting`, `getSetting`, `clearAll`).

### 5.4 `encryption.ts` (Encryption Manager)

- Implements client-side encryption using the Web Crypto API.
- Uses AES-GCM for authenticated encryption.
- Derives the encryption key using PBKDF2 from a salt stored in `localStorage`. This ensures the key is persistent for the user's browser session but not stored directly.
- Handles key derivation, salt generation/storage, IV generation, encryption, and decryption.
- Provides `encrypt<T>(data)` and `decrypt<T>(encryptedString)` methods used by `db.ts`.

### 5.5 `googleCalendarService.ts`

- Handles all interactions with Google APIs (Calendar & Gmail).
- Initializes the Google API Client (`gapi`) and Google Identity Services (`gis`) libraries.
- Manages the Google OAuth 2.0 authentication flow (`authenticate`, `getAuth`).
- Fetches calendar events (`getCalendarEvents`) using specified date ranges.
- Filters fetched events (removes all-day events, holidays, single-attendee meetings).
- Provides user's email (`getUserEmail`).
- Contains logic to construct and send emails via the Gmail API (`users.messages.send` endpoint, used by `ampEmailService.ts`).

### 5.6 `calendarService.ts`

- Defines date range logic (`getDateRanges`, `DAYS_AGO`, `DAYS_AHEAD`).
- Provides functions to import data from Google Calendar (`importGoogleCalendar`) by calling `googleCalendarService`.
- Includes logic to import calendar data from uploaded JSON files (`importCalendarData`, `transformCalendarEvents`).
- Filters meetings based on specific date ranges (`filterMeetingsByDateRange`).

### 5.7 `ampEmailService.ts`

- Responsible for constructing the HTML content of the email report (`generateAmpEmailContent`).
- Fetches necessary data from the `db` (via `settingsStore` indirectly perhaps, or directly) like priorities, meeting status, comments, ratings.
- Formats the data into a structured HTML email.
- Generates Google Calendar links for meetings.
- Calls `googleCalendarService.getAuth()` to get the token and then uses `fetch` to call the Gmail API (`users.messages.send`) to send the composed email to recipients specified by the user.

### 5.8 UI Components (`Plan.tsx`, `Review.tsx`, `Rate.tsx`, etc.)

- Responsible for rendering specific views.
- Fetch data primarily from the `settingsStore`.
- Implement drag-and-drop functionality (`Plan`, `Review`) using `@hello-pangea/dnd` and update the store accordingly (`updateMeetings` action).
- Use sub-components (`MeetingCard`, `MeetingRater`, `StatsPanel`, charting components) for modularity.
- Trigger actions in the `settingsStore` based on user interactions (e.g., rating a meeting, changing status flags, adding comments).

### 5.9 Favicon System

- SVG-based favicons with automatic PNG generation for cross-browser compatibility
- Uses a script (`scripts/generate-favicons.js`) to convert the primary SVG to various required sizes
- Automatically generates favicons during the build process via `npm run prebuild`
- Deployed with proper headers and manifest for PWA and browser compatibility
- Includes sizes: 16x16, 32x32, 180x180 (Apple Touch), 192x192 and 512x512 (Android Chrome)

## 6. Data Flow

1.  **Initialization:** `App.tsx` -> `googleCalendarService.initializeGoogleApi` -> `settingsStore.initializeStore` -> `db.ts` (loads all encrypted data) -> `encryption.ts.decrypt` -> State hydrated in Zustand.
2.  **Import Google Calendar:** `Header.tsx` -> `calendarService.importGoogleCalendar` -> `googleCalendarService.getCalendarEvents` -> `settingsStore.setMeetings` -> `db.ts.setMeeting` -> `encryption.ts.encrypt`.
3.  **User Interaction (e.g., Drag-and-Drop in `Plan.tsx`):** `Plan.tsx` (DnD event) -> Calculates new ranks/priorities -> Calls `settingsStore.updateMeetings` -> `db.ts.setMeeting` (for each updated meeting) -> `encryption.ts.encrypt`.
4.  **Rating Meeting:** `MeetingRater.tsx` -> `settingsStore.setMeetingRating` -> `db.ts.setMeetingRating` -> `encryption.ts.encrypt`.
5.  **Sending Email:** `EmailDialog.tsx` (gets recipients) -> `ampEmailService.sendEmail` -> `ampEmailService.generateAmpEmailContent` (reads data from db/store) -> `googleCalendarService.getAuth` -> `fetch` (Gmail API `users.messages.send`).

## 7. Security Considerations

- **Client-Side Encryption:** The primary security measure for stored data. Relies on the browser's Web Crypto API and key derivation from a locally stored salt. The actual user password/passphrase is not used directly for the symmetric key. Data is only decrypted in the user's browser session.
- **Google OAuth:** Standard secure method for accessing Google data. Access tokens are handled by the Google libraries and `googleCalendarService`.
- **API Keys:** The `VITE_GOOGLE_CLIENT_ID` is stored in `.env`. While Vite replaces this at build time, it's still embedded in the client-side bundle. This is standard practice for OAuth Client IDs meant for client-side flows but should not be used for sensitive _secret_ keys.
- **Data Exposure:** Since decryption happens client-side, decrypted data exists in the application's JavaScript memory during runtime. Standard browser security measures (sandboxing, same-origin policy) provide protection.

## 8. Potential Improvements / Future Work

- **Backend Refactor:** Move Google API interactions (especially email sending if using a backend key becomes necessary) and potentially data storage/encryption to a secure backend service for cross-device syncing and enhanced security.
- **Error Handling:** Implement more robust and user-friendly error handling across all services and components.
- **Testing:** Add unit and integration tests for services and state logic.
- **Performance Optimization:** Analyze performance with large datasets and optimize rendering, data fetching, and encryption/decryption if needed.
- **Code Splitting:** Implement code splitting for faster initial load times.
