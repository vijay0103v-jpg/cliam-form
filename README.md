# Claimora V2 — Expense & Claims Management

Claimora is a web-based expense and reimbursement management application designed to streamline employee travel tracking, expense records, claim submissions and administrative review.

**[Launch Claimora V2](https://claimora-pro-rahul-v2.web.app/)**

## Features

- **Trip tracking:** Dedicated travel and trip management interface with map support.
- **Expense management:** Record and manage business expenses.
- **Claims management:** Submit and track reimbursement claims.
- **Admin console:** Review pending, approved and rejected claims, manage users and handle exceptions.
- **Analytics:** Visual dashboards for expense and claim insights.
- **Authentication:** Email/password sign-in, registration, password reset and role-aware navigation.
- **User experience:** Responsive interface, theme and language settings, and progressive web app installation support.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, JavaScript, Vite 8, CSS, React Router |
| Backend and cloud | Firebase Authentication, Cloud Firestore, Cloud Functions, Cloud Storage |
| Maps | Leaflet, React Leaflet |
| Visualization | Recharts |
| Document utilities | jsPDF, html2canvas, Tesseract.js |
| Hosting | Firebase Hosting |
| Code quality | ESLint |

## Application architecture

```mermaid
flowchart TD
    A[Employee or administrator] --> B[React web application]
    B --> C[Firebase Authentication]
    B --> D[Cloud Firestore]
    B --> E[Cloud Storage]
    B --> F[Cloud Functions]
    G[Firebase Hosting] --> B
```

## Getting started

Install Git and a Node.js version compatible with Vite 8 (Node.js 22.12+ recommended within the 22.x release line).

```bash
git clone https://github.com/vijay0103v-jpg/cliam-form.git
cd cliam-form
npm ci
npm run dev
```

Open the local URL printed by Vite. Access to Firebase-backed functionality requires appropriate project configuration and authorized accounts.

### Build and lint

```bash
npm run lint
npm run build
npm run preview
```

## Project structure

```text
src/
  components/   Shared UI components
  contexts/     Authentication and application state
  pages/        Trips, expenses, claims, analytics and admin
  services/     Firebase and application services
  styles/       Shared design tokens
functions/      Firebase Cloud Functions
public/         Static assets
firebase.json   Firebase deployment configuration
firestore.rules Database access rules
storage.rules   Storage access rules
```

## Deployment

The frontend is hosted on Firebase Hosting. The hosting configuration serves the Vite production output from `dist` and supports single-page application routing.

Authorized maintainers can deploy the frontend using the Firebase CLI after selecting the correct Firebase project:

```bash
npm run build
firebase deploy --only hosting
```

Cloud Functions and database/storage rules have separate deployment requirements. Never deploy to a production project without authorization.

## Security and privacy

Do not commit private keys, passwords, environment secrets, real employee expense records or confidential company data. Client-side route protection must be complemented by server-side authorization and Firebase security rules.

## Developer

[GitHub profile — Vijay](https://github.com/vijay0103v-jpg)
