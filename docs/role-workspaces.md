# Role Workspaces

Run the frontend with `npm run dev` from `frontend` and the API with `npm run start:dev` from `backend`. The backend still uses the project's existing PostgreSQL and environment configuration.

## Restaurant table QR links

Table QR images are generated in the browser and do not send table tokens to an external QR service. The customer URL defaults to the current browser origin; set `VITE_APP_URL` in the frontend runtime environment to override it, for example `https://yumnest.example.com`.

For physical-phone testing, do not encode `localhost` or `127.0.0.1`: those addresses point to the phone itself. Set `VITE_APP_URL` to a host reachable by the phone, such as `http://192.168.1.20:5173`, run Vite with a LAN interface (`npm run dev -- --host 0.0.0.0`), and ensure the backend URL and CORS policy are also reachable from that device. Rebuild/restart the frontend after changing the value.

## Workspace routes

- Restaurant owners: `/restaurant-dashboard` (overview), `/restaurant-dashboard/restaurants`, `/restaurant-dashboard/orders`, `/restaurant-dashboard/menu`, `/restaurant-dashboard/offers`, `/restaurant-dashboard/tables`, `/restaurant-dashboard/reservations`, `/restaurant-dashboard/sales`, `/restaurant-dashboard/reviews`, and `/restaurant-dashboard/profile`.
- Delivery riders: `/delivery` (overview), `/delivery/available`, `/delivery/active`, `/delivery/history`, `/delivery/ratings`, and `/delivery/profile`.

Both route groups require their existing authenticated role. Customer routes and the administrator console remain separate.