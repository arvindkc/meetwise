# MeetWise Requirements Document

**Version:** 1.0
**Date:** 2024-03-30

## 1. Introduction

MeetWise is a web application designed to help users manage, review, rate, and plan their meetings effectively. It integrates with Google Calendar and provides visualization, prioritization, and reporting features to optimize meeting schedules.

## 2. Goals

- Improve meeting productivity and effectiveness.
- Provide insights into meeting load and time allocation.
- Enable users to prioritize upcoming meetings.
- Facilitate feedback collection on past meetings.
- Offer a secure and user-friendly interface.
- Ensure data privacy through client-side encryption.

## 3. Functional Requirements

### 3.1 User Authentication & Authorization

- **FR-AUTH-01:** Users must authenticate via Google OAuth to access Google Calendar data and send emails via Gmail.
- **FR-AUTH-02:** The application must request necessary Google API scopes (calendar read, gmail send).

### 3.2 Data Import & Management

- **FR-DATA-01:** Users must be able to import calendar events from Google Calendar for specified date ranges.
- **FR-DATA-02:** Users must be able to import calendar events from a JSON file.
- **FR-DATA-03:** Imported events must be transformed into the application's `Meeting` data structure.
- **FR-DATA-04:** Meetings should be filterable based on date ranges (e.g., upcoming week, past week, past 90 days).
- **FR-DATA-05:** Application data (meetings, settings, ratings, comments, etc.) must be persistently stored locally in the user's browser.
- **FR-DATA-06:** All sensitive user data stored locally must be encrypted using strong client-side encryption (AES-GCM).
- **FR-DATA-07:** Users must be able to clear all locally stored application data.
- **FR-DATA-08:** The application should provide an option to use mock meeting data for demonstration or testing.

### 3.3 Meeting Review (Dashboard)

- **FR-REV-01:** Display meetings from a defined historical period (e.g., past 90 days).
- **FR-REV-02:** Display visualizations of meeting load over time (e.g., weekly hours chart).
- **FR-REV-03:** Display visualizations of free vs. meeting hours based on a target.
- **FR-REV-04:** Display visualizations of meeting type distribution (if applicable - requires type data).
- **FR-REV-05:** Users must be able to reorder the dashboard components via drag-and-drop.

### 3.4 Meeting Rating

- **FR-RATE-01:** Display meetings from a defined recent period (e.g., past week).
- **FR-RATE-02:** Allow users to rate meetings on a numerical scale (e.g., 1-5).
- **FR-RATE-03:** Allow users to add textual comments to their meeting ratings.
- **FR-RATE-04:** Store meeting ratings and comments persistently and securely.
- **FR-RATE-05:** Display existing ratings for meetings when shown.
- **FR-RATE-06:** Display insights derived from meeting ratings (if implemented).

### 3.5 Meeting Planning

- **FR-PLAN-01:** Display meetings for an upcoming period (e.g., next 7 days).
- **FR-PLAN-02:** Allow users to define weekly priorities (free text).
- **FR-PLAN-03:** Display meetings grouped by priority level (High, Regular, Low).
- **FR-PLAN-04:** Allow users to change a meeting's priority level via drag-and-drop between priority groups.
- **FR-PLAN-05:** Allow users to reorder meetings within a priority group via drag-and-drop.
- **FR-PLAN-06:** Meeting rank/order must be updated and persisted based on drag-and-drop actions.
- **FR-PLAN-07:** Allow users to mark meetings with action flags (e.g., Needs Cancel, Needs Shorten, Needs Reschedule, Prep Required).
- **FR-PLAN-08:** Allow users to add comments specific to planning/actions for a meeting.
- **FR-PLAN-09:** Display meeting statistics for the planned period (Total hours, Target hours, Available hours, Over hours).
- **FR-PLAN-10:** Allow users to configure their target meeting hours per week.
- **FR-PLAN-11:** Display insights derived from upcoming meetings (if implemented).

### 3.6 Reporting & Export

- **FR-REP-01:** Users must be able to generate an email report summarizing meeting plans, priorities, actions needed, and recent ratings.
- **FR-REP-02:** Users must be able to specify one or more recipients for the email report.
- **FR-REP-03:** The email report must be sent as a single email to all specified recipients using the authenticated user's Gmail account via the Gmail API.
- **FR-REP-04:** The email report content should be formatted in HTML.
- **FR-REP-05:** The email report should include links back to the corresponding Google Calendar events.

## 4. Non-Functional Requirements

- **NFR-PERF-01:** The UI must be responsive and performant, handling potentially large numbers of meetings smoothly.
- **NFR-PERF-02:** Data loading and initialization should display appropriate loading indicators.
- **NFR-SEC-01:** All sensitive data stored in the browser (IndexedDB) must be encrypted using the Web Crypto API (AES-GCM with PBKDF2 derived key).
- **NFR-SEC-02:** Google API credentials (Client ID) should be stored securely (e.g., in environment variables) and not hardcoded in the source.
- **NFR-UIUX-01:** The UI must be intuitive and follow modern design principles (using shadcn/ui and Tailwind CSS).
- **NFR-MAINT-01:** The codebase must be well-structured, documented, and follow TypeScript best practices (Clean Code, Async/Await, Error Handling).
- **NFR-ERR-01:** The application must handle errors gracefully (e.g., API errors, data parsing errors, encryption/decryption errors) and provide informative feedback to the user.

## 5. Future Considerations (Out of Scope for v1.0)

- Integration with other calendar providers (Outlook, etc.).
- Real-time collaboration features.
- More advanced meeting analytics and insights.
- Customizable reporting templates.
- Backend storage for cross-device synchronization.
- Automated meeting suggestions/optimizations.
- Service worker for offline capabilities.
