# Yumnest — Project Requirements Audit

**Audit date:** 2026-12-10  
**Scope:** Read-only review of the frontend, backend, tests, configuration and current PostgreSQL schema. No application source, configuration, dependency manifest or database schema was intentionally changed. This report is the only requested deliverable.

## Status definitions

- **COMPLETE** — implemented and verified within the stated scope.
- **PARTIAL** — a backend/data foundation or a portion of the user-facing workflow exists, but the requirement is not end-to-end complete.
- **MISSING** — no functional implementation was found.
- **NEEDS TESTING** — code exists, but current automated tests do not adequately verify the integrated behavior.

## 1. Executive summary

Yumnest has a working NestJS/PostgreSQL foundation and tested backend APIs for authentication, restaurants, menu items, orders and delivery assignments. A read-only connection to the configured PostgreSQL server verified **PostgreSQL 19.0**, the **13 known application tables**, and **17 foreign-key constraints**. In this audit run, all **63 backend unit tests** passed across 14 suites; backend and frontend builds and lint passed. The e2e test was inspected but not run because it imports `AppModule`, whose development configuration can enable schema synchronization.

The React application is still a public catalog prototype: the home page, restaurant listing/search, and menu-item detail are present, but there is no connected customer authentication, cart, checkout, role dashboard, reservation, review, offer, or order-history UI. The running browser reported CORS failures for the live restaurant and menu-item requests from `http://127.0.0.1:5173` to `http://localhost:3000`; those calls therefore did not demonstrate working browser-to-API integration.

Several backend modules and PostgreSQL tables are foundations only. Reservations, reviews, offers, preferences, audit logs and categories have entity/module registration but no corresponding controller/service workflows. Restaurant tables and normalized menu customization groups/options/order-item options are absent. Payment method/status fields are also absent.

The top risks are: (1) no customer ordering UI despite backend order APIs, (2) CORS currently prevents local frontend catalog integration, (3) production migrations are absent while development schema synchronization is enabled, (4) advanced/role-specific workflows are unimplemented, and (5) no CI/CD or meaningful feature-level integration/e2e suite exists.

## 2. Actual frontend architecture

### Structure and state

- React + TypeScript + Vite application, with the shared layout and routing in [frontend/src/App.tsx](frontend/src/App.tsx) and [frontend/src/layouts/AppLayout.tsx](frontend/src/layouts/AppLayout.tsx).
- Routes are `/`, `/restaurants`, `/menu/:id`, `/login`, `/register`, and `/orders`. Unknown paths redirect to `/`.
- TanStack Query is used for catalog reads through [frontend/src/hooks/useRestaurants.ts](frontend/src/hooks/useRestaurants.ts) and [frontend/src/hooks/useMenuItems.ts](frontend/src/hooks/useMenuItems.ts). There is no mutation/auth/cart state layer.
- Axios uses `VITE_API_BASE_URL`, falling back to `http://localhost:3000/api`, in [frontend/src/lib/apiClient.ts](frontend/src/lib/apiClient.ts). [frontend/src/services/catalogService.ts](frontend/src/services/catalogService.ts) calls only `GET /restaurants`, `GET /menu-items`, and `GET /menu-items/:id`.
- Sonner is mounted in the app. React Hook Form, Zod, and Recharts are dependencies but are not used in the reviewed feature code. No frontend test script or frontend test files were found.

### Pages and actual behavior

- [frontend/src/pages/HomePage.tsx](frontend/src/pages/HomePage.tsx) has discovery/search, cuisine cards, featured restaurants, popular dishes, a static promotional section and informational content. It queries live restaurant/menu data and clearly labels preview cards/data.
- [frontend/src/pages/RestaurantsPage.tsx](frontend/src/pages/RestaurantsPage.tsx) provides live restaurant search, cuisine filtering and pagination, plus an explicitly marked preview state.
- [frontend/src/pages/MenuPage.tsx](frontend/src/pages/MenuPage.tsx) displays one menu item fetched by ID. It explicitly says ordering and checkout are unavailable.
- [frontend/src/pages/PlaceholderPage.tsx](frontend/src/pages/PlaceholderPage.tsx) explicitly identifies login, registration and orders as placeholders; it does not collect credentials or submit orders.
- [frontend/src/components/Navbar.tsx](frontend/src/components/Navbar.tsx) has desktop and mobile navigation; [frontend/src/components/Brand.tsx](frontend/src/components/Brand.tsx) renders a Lucide leaf and text rather than the available logo image.

### Visual, responsive and asset findings

- The existing forest/cream/apricot theme, Playfair/DM Sans typography and responsive CSS are in [frontend/src/index.css](frontend/src/index.css) and [frontend/src/App.css](frontend/src/App.css). The stylesheet has breakpoints at 1050px, 1024px, 820px and 580px, plus reduced-motion handling.
- A browser check at 390px showed the mobile menu control and no horizontal overflow. This is a spot check of the home page, not comprehensive device/browser accessibility testing.
- **22 Yumnest image files** are present: `src/assets/brand/yumnest-logo.png`; `src/assets/images/banners/special-offer.jpg`; categories `bbq.jpg`, `beverages.jpg`, `chinese.jpg`, `desserts.jpg`, `fast-food.jpg`, `pakistani.jpg`; dishes `alfredo-pasta.jpg`, `beef-burger.jpg`, `chicken-biryani.jpg`, `chicken-karahi.jpg`, `chicken-tikka.jpg`, `chocolate-brownie.jpg`, `fresh-lemonade.jpg`, `grilled-sandwich.jpg`, `pepperoni-pizza.jpg`; hero `hero-food.jpg`; restaurants `bella-pasta.jpg`, `spice-route.jpg`, `urban-grill.jpg`, `yumnest-garden.jpg`.
- These local files are not imported by the reviewed React components. The current [frontend/src/assets/asset-manifest.ts](frontend/src/assets/asset-manifest.ts) lists 63 different planned `.svg`/`.webp` paths as `MISSING`. None of the provided images matches those exact manifest paths; the manifest and [frontend/IMAGE_ASSET_GUIDE.md](frontend/IMAGE_ASSET_GUIDE.md) therefore need reconciliation. The local photographs are present, but licensing/provenance is not verified.
- **12 hard-coded Unsplash URLs** remain: five in [frontend/src/pages/HomePage.tsx](frontend/src/pages/HomePage.tsx), seven in [frontend/src/lib/demoCatalog.ts](frontend/src/lib/demoCatalog.ts). API-provided `imageUrl` values may also refer to remote resources. Image licensing/provenance has not been verified. Several local files are large (for example, `hero-food.jpg` is about 15.4 MB and `yumnest-garden.jpg` about 10 MB), so image optimization is needed before production.

## 3. Actual backend architecture

- NestJS modules are wired from [backend/src/app.module.ts](backend/src/app.module.ts). `ConfigModule` is global; `TypeOrmModule.forRootAsync` reads `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, and `DB_DATABASE`; PostgreSQL is configured with `autoLoadEntities`; `synchronize` is enabled only when `NODE_ENV === 'development'`.
- [backend/src/main.ts](backend/src/main.ts) sets `/api` as the global prefix and installs a global `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, and `transform`. It does **not** call `enableCors`, matching the browser CORS failure seen during the audit.
- The `.env` file is excluded by [backend/.gitignore](backend/.gitignore); [backend/.env.example](backend/.env.example) contains placeholder database/JWT values. Environment variables are required when read, but there is no startup schema/format validation for the complete configuration.
- Controllers exist for the root/health routes, auth, restaurants, menu items, orders and delivery. The reservations, reviews, offers, preferences, audit and categories modules currently register entities only.
- JWT authentication and the four-role enum (`CUSTOMER`, `RESTAURANT`, `DELIVERY`, `ADMIN`) are implemented. The role decorator/guard are in [backend/src/auth/decorators/roles.decorator.ts](backend/src/auth/decorators/roles.decorator.ts) and [backend/src/auth/guards/roles.guard.ts](backend/src/auth/guards/roles.guard.ts).
- Registration normalizes email, hashes passwords with bcrypt, always creates a `CUSTOMER`, and returns a safe profile. Login checks active status and bcrypt credentials; JWT validation reloads the active user. The safe profile helper excludes the password hash.
- Implemented API routes (all under `/api`):
  - Auth: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`.
  - Restaurants: `GET /restaurants`, `GET /restaurants/:id`, and restaurant-owner `POST`, `PATCH`, soft-deactivation `DELETE`.
  - Menu: `GET /menu-items`, `GET /menu-items/:id`, and restaurant-owner `POST`, `PATCH`, soft-deactivation `DELETE`.
  - Orders: customer `POST /orders`, `GET /orders/my`; role-scoped `GET /orders/:id` and `PATCH /orders/:id/status`.
  - Delivery: `POST /delivery/assignments`, `GET /delivery/my-assignments`, `GET /delivery/assignments/:id`, `PATCH /delivery/assignments/:id/status`.
  - Health: `GET /health`.
- Restaurant/menu/order/delivery DTOs use `class-validator`; order creation uses a TypeORM transaction, database menu prices, availability/ownership checks, integer quantities, status logs and decimal-safe money calculations. Delivery assignment/status updates also use transactions and synchronize order status.
- No Socket.IO gateway/handler, email sender, scheduled workflow, category/reservation/review/offer/preferences/audit API, admin controller, or migration files were found.

## 4. Database and entity assessment

### Live PostgreSQL schema

Read-only queries against the configured database verified PostgreSQL **19.0**, these **13 public tables**, and **17 foreign-key constraints**:

`users`, `restaurants`, `categories`, `menu_items`, `orders`, `order_items`, `order_status_logs`, `delivery_assignments`, `reservations`, `reviews`, `offers`, `user_preferences`, `audit_logs`.

The observed foreign keys correspond to the code relationships:

- Users own restaurants and are customers on orders, reservations and reviews; users may be delivery assignees; preferences are one-to-one with users; audit-log user is nullable.
- Restaurants relate to menu items, orders, reservations, reviews and offers.
- Categories relate to menu items.
- Orders relate to order items and status logs and have a one-to-one delivery assignment.
- Menu items are referenced by order items.

The matching entity files are under [backend/src/users/entities](backend/src/users/entities), [backend/src/restaurants/entities](backend/src/restaurants/entities), [backend/src/categories/entities](backend/src/categories/entities), [backend/src/menu/entities](backend/src/menu/entities), [backend/src/orders/entities](backend/src/orders/entities), [backend/src/delivery/entities](backend/src/delivery/entities), [backend/src/reservations/entities](backend/src/reservations/entities), [backend/src/reviews/entities](backend/src/reviews/entities), [backend/src/offers/entities](backend/src/offers/entities), [backend/src/preferences/entities](backend/src/preferences/entities), and [backend/src/audit/entities](backend/src/audit/entities).

### Missing schema and modeling gaps

- `restaurant_tables`: **absent**. `Reservation` has no table relation, table capacity, or table availability model.
- `customization_groups`, `customization_options`, `order_item_options`: **absent**. `OrderItem.selectedCustomizations` is a JSONB snapshot field, but order creation always writes `{}`; there is no menu option/group model, price validation, or option relationship.
- Payment table/fields: **absent**. `Order` has no payment method, payment status, or transaction record. The current order API does not accept a payment method.
- Existing `Offer` has discount metadata and `Order` has a `discount` numeric column, but order creation always sets the discount to `0.00`; no offer association/redemption is recorded.
- Existing `Review` has customer/restaurant uniqueness and rating constraints, but no moderation state or order reference.
- Existing `Restaurant.rating` is numeric, but no review workflow or verified rating aggregation/update path was found.

All 13 listed entities/tables and their relationships are present in code and the live schema; the missing tables above require migrations before their normalized functionality can be implemented. There are no migration files. Production `synchronize` is off, so migrations are needed for controlled production schema evolution.

**Schema-test caveat:** the live schema inventory in this audit ran in a read-only transaction. The e2e test imports `AppModule`, where TypeORM `synchronize` is enabled when `NODE_ENV` is `development`; the e2e test was therefore not run against the configured database. The test should be isolated from any persistent database before it is run.

## 5. Functional requirements checklist

The approved proposal references below use its scope and functional requirements/use cases (Sections 2–4), data model (Section 8), recommender methodology (Section 11), testing/deployment criteria (Sections 13–14), priorities (Section 15), and API appendix. Requirement names follow the proposal scope; the status is based on inspected code and the validation recorded in this report.

### Customer functionality — Proposal Sections 2–4, customer requirements/use cases

| Requirement | Status | Verified implementation / gap |
|---|---|---|
| Registration and login | **PARTIAL** | Backend APIs work under unit tests; frontend routes are non-submitting placeholders. |
| Customer profile management | **PARTIAL** | Safe `GET /auth/me` and user fields exist; no profile update endpoint/UI. |
| Restaurant discovery | **PARTIAL** | Home/listing query the API and use labeled previews; browser API requests currently fail on CORS. |
| Restaurant search and filtering | **PARTIAL** | Backend supports search/cuisine/pagination and listing UI exposes them; live integration is CORS-blocked. |
| Restaurant details | **PARTIAL** | Backend `GET /restaurants/:id` exists; no restaurant-detail frontend route/page. |
| Menu browsing | **PARTIAL** | Home uses featured menu reads and `/menu/:id` shows a single item; no restaurant menu listing page. |
| Food customisations and add-ons | **MISSING** | No option groups/options or usable selection flow; order snapshots remain `{}`. |
| Shopping cart | **MISSING** | No cart state, cart page or persistence. |
| Checkout | **MISSING** | No checkout UI or submission flow. |
| Simulated payment methods | **MISSING** | No payment method/status fields or request handling. |
| Order placement | **PARTIAL** | Backend customer API exists and is unit-tested; no frontend order flow, payment handling or customizations. |
| Order history | **PARTIAL** | `GET /orders/my` exists; `/orders` frontend page is a placeholder. |
| Order tracking | **PARTIAL** | Order status can be fetched/updated; no customer tracking page, live events or driver location. |
| Reservations | **PARTIAL** | Entity/status model exists; no reservation API or frontend workflow. |
| Reviews and ratings | **PARTIAL** | Entity and constraints exist; no submission/listing/moderation API or UI, and no aggregation workflow. |
| Offers and discounts | **PARTIAL** | Offer entity exists; no API/UI or order discount application. |
| QR-based ordering | **MISSING** | No table entity, QR generation/validation or QR order workflow. |
| Personalised food recommendations | **MISSING** | No recommender; popular home content is not personalized. |

### Restaurant functionality — Proposal Sections 2–4, restaurant requirements/use cases

| Requirement | Status | Verified implementation / gap |
|---|---|---|
| Restaurant owner dashboard | **MISSING** | No role dashboard or frontend owner routes. |
| Restaurant profile management | **PARTIAL** | Owner CRUD/soft-deactivation API exists; no owner UI. |
| Menu management | **PARTIAL** | Owner menu-item CRUD/availability API exists; no owner UI. |
| Category management | **PARTIAL** | Category entity exists; no category service/controller or UI. |
| Food availability management | **PARTIAL** | Menu item `PATCH` supports `isAvailable`; no UI. |
| Order management | **PARTIAL** | Backend order detail/status APIs exist; no restaurant dashboard/list UI. |
| Order status updates | **PARTIAL** | Backend role/transition checks and status logs exist; no restaurant UI or API e2e workflow. |
| Reservation management | **PARTIAL** | Reservation entity exists; no API/UI or table allocation. |
| Offer management | **PARTIAL** | Offer entity exists; no CRUD API/UI. |
| Restaurant analytics | **MISSING** | No analytics endpoints/pages; Recharts is unused. |
| Sales reports | **MISSING** | No report query/API/UI. |

### Delivery functionality — Proposal Sections 2–4, delivery requirements/use cases

| Requirement | Status | Verified implementation / gap |
|---|---|---|
| Delivery partner dashboard | **MISSING** | No delivery UI/routes. |
| Assigned deliveries | **PARTIAL** | `GET /delivery/my-assignments` exists; no frontend. |
| Delivery status updates | **PARTIAL** | Protected API handles assignment statuses; no frontend. |
| Pickup and delivery workflow | **PARTIAL** | Backend transaction updates assignment/order timestamps/status; no client workflow or feature e2e test. |
| Delivery history | **PARTIAL** | The assignment list can return assignments; no dedicated frontend/history UX or pagination. |

### Administrator functionality — Proposal Sections 2–4, administrator requirements/use cases

| Requirement | Status | Verified implementation / gap |
|---|---|---|
| Admin dashboard | **MISSING** | No admin routes/pages. |
| User management | **MISSING** | No admin users API/controller/UI. |
| Role management | **PARTIAL** | Role enum and guard exist; no controlled role-management workflow. Public registration correctly forces CUSTOMER. |
| Restaurant management | **PARTIAL** | Owner APIs exist; no admin restaurant list/moderation controls. |
| Order monitoring | **PARTIAL** | Admin can retrieve an order by ID and update its status; no all-orders admin listing/dashboard. |
| Review moderation | **PARTIAL** | Review entity exists; no moderation API, UI or moderation status. |
| Offer monitoring | **PARTIAL** | Offer entity exists; no admin API/UI. |
| Audit logs | **PARTIAL** | Audit entity/table exists; no writer/interceptor/service or admin reader. |
| System analytics | **MISSING** | No system-wide reports or dashboard. |

### Advanced system requirements — Proposal Sections 3–4 and 13–14

| Requirement | Status | Verified implementation / gap |
|---|---|---|
| Real-time updates using Socket.IO | **MISSING** | Server/client packages are not evidence of a gateway; no gateway or frontend socket client found. |
| AI-powered recommendations | **MISSING** | No model/provider or recommendation service. |
| Email notifications | **MISSING** | No mail service/provider or notification workflow. |
| PDF report generation | **MISSING** | No PDF library or report endpoint. |
| Security and access control | **PARTIAL** | JWT, roles, owner checks, safe profiles and validation exist; see security gaps below. |
| Data validation | **PARTIAL** | Global pipe and DTO validation cover implemented APIs; entity-only modules have no request/API validation. |
| Error handling | **PARTIAL** | Nest exceptions and UI query error states exist; CORS prevents current live calls, and no shared error-response/interceptor strategy was found. |
| Unit testing | **PARTIAL** | 63 backend tests pass across 14 suites; there are no frontend tests and no unit coverage for entity-only modules. |
| Integration testing | **MISSING** | No feature-level PostgreSQL integration suite was found. |
| End-to-end testing | **PARTIAL** | One backend root-route smoke test exists but was not run in this audit; no customer/restaurant/delivery workflows are covered. |
| CI/CD | **MISSING** | No workflows/pipeline configuration found; the root has no Git repository, and the backend is a separate uncommitted Git repository. |
| Deployment readiness | **PARTIAL** | Backend env example and scripts exist; production migrations, CI, frontend env example, CORS allowlist and deployment configuration are absent. |

### Non-functional requirements — Proposal Section 4

| Requirement | Status | Evidence, gap and dependency |
|---|---|---|
| NFR-01 Performance | **NEEDS TESTING** | No performance/load measurements or query benchmarks were found; optimize after core workflows and representative data exist. |
| NFR-02 Security | **PARTIAL** | JWT, role/ownership guards, bcrypt and DTO validation exist; CORS policy, rate limiting, configuration validation and security testing remain (Sections 3, 8). |
| NFR-03 Responsive usability | **PARTIAL** | Responsive public pages and a narrow-viewport spot check exist; role-specific pages and broader device/browser verification are missing. |
| NFR-04 Modular architecture | **PARTIAL** | NestJS feature modules and organized React folders exist, but several backend modules only register entities and no role dashboards are implemented. |
| NFR-05 Transactional reliability | **PARTIAL** | Order and delivery mutations use transactions; database-backed rollback/concurrency tests are missing. |
| NFR-06 Availability and recovery | **PARTIAL** | `/api/health` checks a database query, but deployment, uptime, backup and recovery behavior are not configured or verified. |
| NFR-07 Maintainability | **PARTIAL** | TypeScript, DTOs and feature modules exist; migrations, whole-project CI, maintained runbooks and frontend tests are absent. |
| NFR-08 Accessibility | **PARTIAL** | Semantic markup and some labels/ARIA exist; keyboard, contrast and screen-reader testing is not demonstrated. |
| NFR-09 Real-time latency | **MISSING** | No WebSocket gateway/client or event delivery path exists, so latency requirements cannot be tested. |
| NFR-10 Auditability | **PARTIAL** | `audit_logs` entity/table exists, but no event writer, query API or operational retention policy was found. |

## 6. Missing and incomplete feature implementation notes

Endpoint names below are explicitly **proposals** where not already implemented; they are not claims about existing routes.

The checklists map to these detailed assessments: authentication/profile §6.1; discovery/menu §6.2; customizations/cart/checkout/payment §6.3; orders/tracking §6.4; restaurant management §6.5; delivery §6.6; reservations/reviews/offers/preferences §6.7; QR ordering §6.8; recommendations §6.9; administrator/audit workflows §6.10; real-time, email, analytics and PDF §6.11. Each assessment identifies relevant frontend/backend locations, schema implications, existing or proposed endpoints, and dependencies.

### 6.1 Customer accounts and profiles

- **Missing:** connect registration/login UI to the existing auth APIs; store/use the JWT safely; add protected route handling; add profile edit and account screens. The only implemented profile API is `GET /api/auth/me`.
- **Frontend:** [frontend/src/App.tsx](frontend/src/App.tsx), [frontend/src/pages/PlaceholderPage.tsx](frontend/src/pages/PlaceholderPage.tsx), [frontend/src/components/Navbar.tsx](frontend/src/components/Navbar.tsx), [frontend/src/lib/apiClient.ts](frontend/src/lib/apiClient.ts).
- **Backend:** existing auth is in [backend/src/auth](backend/src/auth); [backend/src/users/users.service.ts](backend/src/users/users.service.ts) has lookup/customer creation but no user controller/profile update.
- **Database:** no change for editing existing name/email/phone fields; saved addresses or additional profile attributes would need schema work.
- **Endpoints:** existing `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`; proposed `PATCH /api/users/me` (and optionally address CRUD).
- **Dependencies:** JWT lifecycle/client state, role-aware routing, CORS, account validation and a secure role-provisioning process.

### 6.2 Restaurant discovery, details, categories and menus

- **Missing:** browser-to-API CORS, restaurant detail page, restaurant-specific menu list, category listing/filter UI, and local-image integration. The API already supports restaurant detail and menu filtering by `restaurantId`/`categoryId`; the frontend currently does not use all of those capabilities.
- **Frontend:** [frontend/src/pages/RestaurantsPage.tsx](frontend/src/pages/RestaurantsPage.tsx), [frontend/src/pages/MenuPage.tsx](frontend/src/pages/MenuPage.tsx), [frontend/src/services/catalogService.ts](frontend/src/services/catalogService.ts), [frontend/src/lib/demoCatalog.ts](frontend/src/lib/demoCatalog.ts), [frontend/src/assets/asset-manifest.ts](frontend/src/assets/asset-manifest.ts).
- **Backend:** existing controllers/services in [backend/src/restaurants](backend/src/restaurants) and [backend/src/menu](backend/src/menu); [backend/src/categories](backend/src/categories) has only an entity module.
- **Database:** no change for basic detail/list/filter. No schema change for category read API; category data already exists. Image upload/storage is not implemented.
- **Endpoints:** existing `GET /api/restaurants`, `GET /api/restaurants/:id`, `GET /api/menu-items?restaurantId=...&categoryId=...`, `GET /api/menu-items/:id`; proposed `GET /api/categories`.
- **Dependencies:** resolve CORS first, then route/menu UX, actual categories, and local image references. Do not treat preview content as real API data.

### 6.3 Cart, customizations, checkout and payment

- **Missing:** all customer cart/checkout UI; selectable options/add-ons; price validation for customizations; payment selection; payment outcome/persistence; order discounts. Current `POST /api/orders` accepts restaurant, menu item IDs, quantities and delivery address only.
- **Frontend:** [frontend/src/pages/MenuPage.tsx](frontend/src/pages/MenuPage.tsx), [frontend/src/pages/PlaceholderPage.tsx](frontend/src/pages/PlaceholderPage.tsx), [frontend/src/App.tsx](frontend/src/App.tsx); no cart/checkout state or page exists.
- **Backend:** existing order DTO/service/controller at [backend/src/orders](backend/src/orders). Create-order correctly uses DB prices and a transaction, but sets delivery fee/discount to zero and initializes customizations to `{}`.
- **Database:** add normalized customization group/option and order-item-option structures (or a deliberately designed snapshot model); add payment method/status if payment choice must persist; optionally link applied offers to orders. Restaurant tables and order table association are needed for dine-in/QR orders.
- **Endpoints:** existing `POST /api/orders`; proposed customization read endpoints (e.g. `GET /api/menu-items/:id/customizations`) only after the model is selected. Payment must remain simulated/COD; no gateway should be assumed.
- **Dependencies:** schema migrations and pricing rules precede a reliable cart/checkout. Auth and CORS are prerequisites for submitting orders.

### 6.4 Order history and tracking

- **Missing:** customer order-history UI, order detail/tracking UI and live status updates. Current API supports customer-owned history/detail and role-scoped status changes.
- **Frontend:** `/orders` is handled by [frontend/src/pages/PlaceholderPage.tsx](frontend/src/pages/PlaceholderPage.tsx); no order hooks or tracking components exist.
- **Backend:** [backend/src/orders/orders.controller.ts](backend/src/orders/orders.controller.ts), [backend/src/orders/orders.service.ts](backend/src/orders/orders.service.ts), [backend/src/orders/order-status-transitions.ts](backend/src/orders/order-status-transitions.ts).
- **Database:** no change for basic order status history; `orders` and `order_status_logs` already exist. Driver location tracking would require a separate location model if in scope.
- **Endpoints:** existing `GET /api/orders/my`, `GET /api/orders/:id`, `PATCH /api/orders/:id/status`. No customer-facing tracking endpoint beyond these reads.
- **Dependencies:** auth integration, customer UI, status event transport, and tests for ownership/transition rules.

### 6.5 Restaurant owner workflows and categories

- **Missing:** owner dashboard and UI for restaurant profile, menu, availability, orders, reservations and offers. Owner APIs exist for restaurant/menu item management. No category CRUD exists.
- **Frontend:** no owner routes/pages in [frontend/src/App.tsx](frontend/src/App.tsx); common layout is [frontend/src/layouts/AppLayout.tsx](frontend/src/layouts/AppLayout.tsx).
- **Backend:** owner APIs in [backend/src/restaurants](backend/src/restaurants) and [backend/src/menu](backend/src/menu); category entity only in [backend/src/categories](backend/src/categories); no reservation/offer services/controllers.
- **Database:** no change for current profile/menu APIs; new reporting indexes may be warranted after query patterns are measured. Reservation table allocation needs the missing table schema. Category table already exists.
- **Endpoints:** existing restaurant/menu CRUD routes; proposed `GET/POST/PATCH/DELETE /api/categories` with admin/owner policy; reservation/offer routes detailed below.
- **Dependencies:** implement role-aware frontend navigation and establish how restaurant-owner accounts are provisioned.

### 6.6 Delivery dashboard and history

- **Missing:** all delivery-facing frontend views, assignment detail/history UX and end-to-end verification.
- **Frontend:** no delivery pages or route in [frontend/src/App.tsx](frontend/src/App.tsx).
- **Backend:** [backend/src/delivery](backend/src/delivery) implements assignment, access checks, status transitions, timestamps and order synchronization.
- **Database:** existing assignment/order relationships support the basic workflow; no change for basic delivery status history. Add location data only if live map tracking is required.
- **Endpoints:** existing `/api/delivery/assignments`, `/api/delivery/my-assignments`, `/api/delivery/assignments/:id`, `/api/delivery/assignments/:id/status`.
- **Dependencies:** delivery-role onboarding, route protection, CORS, UI and feature-level integration tests.

### 6.7 Reservations, reviews, offers and preferences

- **Missing:** service/controller/DTO/API/UI for each domain. Their entity modules do not implement workflows.
- **Frontend:** no reservation/review/offer/preferences routes or components under [frontend/src/pages](frontend/src/pages) or [frontend/src/components](frontend/src/components).
- **Backend:** entity-only modules at [backend/src/reservations](backend/src/reservations), [backend/src/reviews](backend/src/reviews), [backend/src/offers](backend/src/offers), [backend/src/preferences](backend/src/preferences).
- **Database:** basic create/read/update workflows can use current tables. Add restaurant tables and a reservation table FK for table assignment; add review moderation state for moderation; add an offer/order association if redemption must be auditable.
- **Endpoints:** proposed `POST /api/reservations`, `GET /api/reservations/my`, restaurant-scoped reservation list/status routes; `GET/POST /api/restaurants/:id/reviews`; `GET /api/offers` plus owner offer CRUD; `GET/PATCH /api/users/me/preferences`.
- **Dependencies:** authentication and role policy, DTOs/validation, reservation capacity/conflict rules, eligibility/moderation rules, and discount calculation before order integration.

### 6.8 QR-based ordering

- **Missing:** restaurant-table model, unique/rotatable table token, QR creation/validation and a dine-in order flow. A static QR image alone is insufficient.
- **Frontend:** no QR/table routes or scanner UI in [frontend/src/App.tsx](frontend/src/App.tsx).
- **Backend:** no QR/table controller, service or entity.
- **Database:** add `restaurant_tables` and relation(s) from reservation/order to table; store only appropriate token data, not a trusted client-supplied table identity.
- **Endpoints:** proposed public/table-token resolution and authenticated/guest order submission routes; define access and expiry before naming production routes.
- **Dependencies:** table schema, order flow, abuse prevention and restaurant ownership/authorization.

### 6.9 Personalised recommendations

- **Missing:** recommendation service, UI and evidence of personalization. The `UserPreference` entity is not consumed by an API; home popular dishes are generic API/preview content.
- **Proposal method to preserve:** apply hard filters first (closed/unavailable restaurants and dietary conflicts), then rank using history affinity, cuisine match, price fit and rating/popularity with the proposal's default weights (0.4/0.2/0.2/0.2); support cold start and explain recommendation reasons. Evaluate against a popularity baseline using HR@10, P@5, MRR and coverage before claiming recommendation quality.
- **Frontend:** [frontend/src/pages/HomePage.tsx](frontend/src/pages/HomePage.tsx) has generic popular dishes; no personalized section or query exists.
- **Backend:** no recommendation service/controller; preference entity only at [backend/src/preferences](backend/src/preferences).
- **Database:** preferences and orders provide a starting point. Additional interaction/event data may be needed after the algorithm and privacy policy are defined.
- **Endpoints:** proposed `GET /api/recommendations` for the authenticated customer.
- **Dependencies:** account/preferences UI, order history, consent/privacy, then a measurable baseline recommender before any external AI provider.

### 6.10 Administrator operations and auditability

- **Missing:** admin UI and admin user/role/restaurant/order/review/offer/audit APIs. Current role guards only protect existing APIs; role enum does not provide a role-management workflow.
- **Frontend:** no admin route/dashboard in [frontend/src/App.tsx](frontend/src/App.tsx).
- **Backend:** no admin controller/service. [backend/src/audit](backend/src/audit) contains only an entity/module. Order APIs allow limited admin detail/status actions but not global listing.
- **Database:** existing users/restaurant/order/review/offer/audit tables cover basic records. Add moderation fields and relations only where required by explicit policy.
- **Endpoints:** proposed `/api/admin/users`, role changes, restaurant/order/review/offer/audit listing and moderation routes; enforce ADMIN-only authorization and pagination.
- **Dependencies:** secure administrator bootstrap, audit event writes, authorization matrix, DTOs and integration tests.

### 6.11 Real-time updates, email, analytics and PDF

- **Missing:** Socket.IO gateway and frontend client; notification/email service; analytics/report queries; PDF generation.
- **Frontend:** no sockets, notification center, chart pages or report downloads; Recharts is installed but unused.
- **Backend:** no gateway/event publisher, email provider, reporting service or PDF module.
- **Database:** no new schema required for status broadcasting or basic aggregates. Email delivery may need an outbox/queue for reliability; reporting may need indexes/materialized views only after measured load.
- **Endpoints/events:** proposed socket events for order status and delivery changes; proposed analytics/report routes scoped by role. These do not currently exist.
- **Dependencies:** define event authorization and delivery guarantees, choose email/PDF providers, secure secrets, then add observability and failure/retry behavior.

## 7. Existing features that need testing

- **Verified by existing backend unit suite:** auth service/controller, roles guard, user service, restaurant service/controller, menu-item service/controller, orders service/controller and delivery service/controller. The run completed **14 suites / 63 tests passed**.
- **E2E source inspected:** [backend/test/app.e2e-spec.ts](backend/test/app.e2e-spec.ts) contains one `/` GET smoke test. It was not run in this audit because it imports `AppModule`; when `NODE_ENV=development`, TypeORM synchronization is enabled. No customer, restaurant, order or delivery e2e workflow is present.
- **Database:** this audit used a read-only transaction to confirm PostgreSQL 19.0, the 13 public application tables and 17 foreign keys. No record-level CRUD workflow was tested by that query.
- **Frontend:** no test files or `test` script exist. Browser review verified the home page and one 390px viewport; it also exposed the CORS failures.
- **Coverage still needed:** database-backed API integration tests; auth-to-order-to-delivery e2e; role/ownership denial cases across actual controllers; migration tests; frontend component/accessibility/mobile tests; network failure/retry tests.

## 8. Security and validation gaps

### Strengths observed

- Registration forces `CUSTOMER`; DTO whitelist/forbid behavior blocks extra request fields from becoming mass assignment.
- Passwords are bcrypt-hashed (12 rounds); safe user profiles omit password hashes.
- JWT validation checks token claims and reloads the active user.
- Existing owner/assignment checks use the authenticated user; order prices are read from the database, not accepted from the customer.
- Core DTOs and a global `ValidationPipe` validate inputs; database constraints cover key money, quantity, party-size, rating and date invariants.
- `.env` is ignored and the example file contains placeholders only.

### Gaps to close

- Enable an explicit local/production CORS allowlist. The current live browser request is rejected because the backend sends no `Access-Control-Allow-Origin`.
- Add configuration schema validation, including a strong non-placeholder JWT secret, valid port/DB values and deployment-required settings.
- Add rate limiting/brute-force protections to registration/login; email verification, password reset and credential-change flows are absent.
- Define token refresh/revocation/session policy. The current access-token flow is simple and reloads active users, but no refresh/revoke workflow exists.
- No role-provisioning/admin policy exists for creating RESTAURANT, DELIVERY or ADMIN accounts; do not expose unrestricted role assignment.
- Ensure database migrations, rather than development `synchronize`, manage production schema changes. The e2e test imports `AppModule` and can invoke schema synchronization when `NODE_ENV=development`.
- Review image URL policy and API-supplied `imageUrl` values; no local upload/storage pipeline or host policy exists.
- Add audit-log writes for security-sensitive changes before treating the `audit_logs` table as operational audit coverage.
- Security testing is limited to unit-level guard/ownership cases; no threat model, dependency audit, penetration test or production configuration validation was found.

## 9. UI/UX gaps

- Current branding and responsive public homepage are established; mobile navigation and loading/empty/error states are present.
- Authentication and orders are plainly labeled previews/placeholders, which avoids falsely claiming those flows work.
- There is no restaurant detail/menu browsing journey, cart, checkout, account area or role-specific navigation.
- The homepage promo block is editorial copy, not a connected offer. Ratings shown on cards are data display, not a review flow.
- Local food/brand assets exist but are unused, while 12 hard-coded Unsplash URLs remain. The asset manifest is out of sync with the actual files. Large local images need compression/resizing and licensing provenance should be documented.
- Browser connectivity currently fails due to CORS, so the real API-backed states are not usable in the shared local browser setup despite the query/error UI.
- Accessibility is partially addressed with semantic sections, labels and ARIA; keyboard/focus behavior, color contrast, screen-reader flows and full route-level responsive behavior still need testing.

## 10. Testing and deployment gaps

### Commands run

| Command | Result |
|---|---|
| `backend: npm test -- --runInBand` | PASS — 14 suites, 63 tests |
| `backend: npm run test:e2e -- --runInBand` | NOT RUN — imports `AppModule`; can invoke development `synchronize` against the configured database |
| `backend: npm run build` | PASS |
| `backend: npm run lint` | PASS |
| `frontend: npm run build` | PASS |
| `frontend: npm run lint` | PASS |

### Missing deployment/test infrastructure

- No frontend test runner/script or component tests.
- No feature-level PostgreSQL integration suite; the single e2e test only checks the root response.
- No CI workflow was found under `.github`; no pipeline runs builds/tests/lint on changes.
- The workspace root is not a Git repository; `backend/` has a separate initialized Git repository with no commits. This complicates consistent whole-project CI/versioning.
- No TypeORM migrations were found. `synchronize` is development-only, leaving production schema changes unmanaged.
- No Docker/Compose or deployment environment template was found. Backend has a Nest deploy script, but no configured deployment pipeline was verified.
- Frontend lacks a `.env.example` for `VITE_API_BASE_URL`; backend `.env.example` exists.
- Backend/Frontend README files are starter-oriented; no maintained end-to-end API or deployment guide was found.
- The e2e caveat in section 4 should be resolved before running this test against any non-disposable database.

## 11. Dependencies and implementation risks

### Proposal scope boundaries

- Keep payments simulated/COD; a real card or bank gateway is outside the approved scope.
- Native mobile applications and automatic delivery-route optimization are excluded.
- Do not claim production-scale load testing or commercial logistics capabilities; the proposal excludes those.
- The recommender must follow the proposal's explainable content-based/hybrid methodology and evaluation criteria rather than being represented as a generic external-AI integration.

1. **API connectivity:** CORS is a direct blocker for the local frontend. Solve and verify it before attributing catalog failures to API logic.
2. **Schema migrations:** customization, table, payment, moderation and offer-redemption features require planned migrations. Do not rely on production `synchronize`.
3. **Order calculation integrity:** preserve current server-side menu pricing and transaction behavior; add validated customization prices, offer limits and payment persistence without trusting client totals.
4. **Role onboarding:** customer registration exists, but restaurant/delivery/admin provisioning is undefined. Dashboard work depends on a safe account activation/role assignment process.
5. **Feature foundations are not APIs:** existing entity-only modules may give a false impression that reservation, review, offers, preferences and audit workflows are complete.
6. **No frontend-to-backend feature suite:** current API unit tests cannot prove the full browser/JWT/PostgreSQL journey.
7. **Asset drift/performance:** local images are not wired into the UI, the manifest paths/statuses are stale, external Unsplash dependencies remain, and several image files are large.
8. **Operational readiness:** no CI, migrations, complete environment validation, CORS policy or verified production deployment.
9. **Dependencies:** approved packages such as Recharts, React Hook Form and Zod are present but unused; Socket.IO exists on the backend, but there is no gateway or frontend client. Avoid adding packages until the chosen implementation requires them.

## 12. Recommended implementation order

1. **Authentication and protected routes:** connect the existing auth APIs to registration/login UI, establish safe token handling, account/profile screens, route guards and a secure process to provision non-customer roles.
2. **Restaurant discovery and menu browsing:** resolve CORS, retain current discovery behavior, and complete restaurant-detail and restaurant-specific menu journeys.
3. **Cart, customizations and checkout:** design validated customizations and simulated payment/COD persistence; implement cart and checkout without trusting client totals. Review required schema changes before implementation.
4. **Order placement and tracking:** connect order submission, history, status details and customer tracking to existing order APIs and status logs.
5. **Role dashboards and restaurant/delivery workflows:** add customer, restaurant, delivery and admin shells; connect existing restaurant/menu/order/delivery APIs and implement missing category/admin workflows.
6. **Reservations, QR ordering, reviews and offers:** define table capacity/conflict rules, QR token lifecycle, review eligibility/moderation and offer eligibility/redemption before designing APIs and migrations.
7. **Real-time updates:** add server gateway and frontend client only after order state transitions and authorization are stable; define event access and reconnect behavior.
8. **AI recommendations:** implement the proposal's explainable hybrid ranking, cold-start behavior and evaluation against a popularity baseline; add privacy controls before using user history.
9. **Analytics, email and PDF reports:** add role-scoped aggregate queries, email delivery/outbox policy and PDF reports after operational workflows produce reliable records.
10. **Testing, security and deployment:** add disposable-DB integration tests and complete e2e flows, frontend tests, CORS/rate-limit/config hardening, migrations, CI/CD and production deployment verification. Keep schema synchronization disabled for persistent test and production databases.

Do not begin major architectural or database changes without the user's approval. This report is the assessment and proposed sequence; no feature implementation is included.

