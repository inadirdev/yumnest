# Yumnest

Yumnest is a restaurant discovery and the
 food ordering application built around local restaurant menus, customer ordering, and a role-protected restaurant-owner workspace.

## Features

- Browse restaurants, search and filter by cuisine, and view each restaurant's live menu.
- Explore menu categories, dietary tags, item availability, and customization options.
- Build a cart, validate it against the current menu, and place cash-on-delivery orders.
- View customer order history, details, and status timelines.
- Manage restaurant profiles from a `RESTAURANT`-only dashboard. Public registration creates `CUSTOMER` accounts only.

## Technology

- Frontend: React, TypeScript, Vite, React Router, TanStack Query.
- Backend: NestJS, TypeScript, TypeORM, PostgreSQL.
- Visual identity: forest green `#183D32`, warm cream `#F8F6F0`, and editorial Playfair Display / DM Sans typography.

## Local development

Prerequisites: Node.js/npm and a PostgreSQL database configured for the backend schema.

1. Copy `backend/.env.example` to `backend/.env` and set the PostgreSQL connection, a strong `JWT_SECRET`, and `FRONTEND_ORIGIN`. Never commit `.env` files or real credentials.
2. In `backend`, install dependencies with `npm ci` and start the API with `npm run start:dev` (default: `http://localhost:3000/api`).
3. In `frontend`, install dependencies with `npm ci` and start Vite with `npm run dev` (default: `http://localhost:5173`). The frontend API base defaults to `http://localhost:3000/api`; set `VITE_API_BASE_URL` only when using another API address.

Restaurant-owner routes require an existing active user with the `RESTAURANT` role. Do not run database seeds against a database containing data you need to preserve.

## Verification

Run these commands from the corresponding `backend` or `frontend` directory:

```text
Backend:  npm test -- --runInBand
Backend:  npm run build
Backend:  npm run lint
Frontend: npm run build
Frontend: npm run lint
```

The backend tests use isolated test fixtures; do not use production credentials for local development or verification.