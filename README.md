# Soleil & Sage Commerce

Soleil & Sage is a multi-application commerce project for fashion, footwear, and beauty. The repository contains a customer storefront, an operations-focused admin portal, and a backend API foundation.

## Repository status

The project is in active development. The storefront reads its active catalog and availability from the public API, while the authenticated admin portal provides product visibility controls, inventory levels, stock adjustments, and movement history.

## Tech stack

- React 19 and Vite 8
- React Router 7 in the storefront
- Node.js and Express 5 API
- ESLint 10
- npm workspaces
- Supabase PostgreSQL, Auth, Storage, migrations, and Row Level Security
- Supabase password authentication with staff role authorization
- Vitest, Testing Library, Supertest, and GitHub Actions CI

## Applications

| Workspace | Purpose | Default URL |
| --- | --- | --- |
| `@soleil/storefront` | Customer shopping experience | `http://localhost:5173` |
| `@soleil/admin` | Staff inventory and order management | `http://localhost:5174` |
| `@soleil/api` | Secure commerce API | `http://localhost:4000` |

The admin portal is connected to Supabase through the API but must not yet be treated as production-ready.

## Getting started

### Requirements

- Node.js 22 or newer
- npm 10 or newer
- Docker-compatible container runtime for the local Supabase stack

### Installation

```bash
git clone git@github.com:AleenaSehar/E-commerce-store.git
cd E-commerce-store
npm install
```

### Run an application

Run each application in a separate terminal when working across the full system:

```bash
npm run dev:storefront
npm run dev:admin
npm run dev:api
```

`npm run dev` remains an alias for the customer storefront.

## Available commands

```bash
npm run dev               # Start the storefront
npm run dev:storefront    # Start the storefront on port 5173
npm run dev:admin         # Start the admin portal on port 5174
npm run dev:api           # Start the API on port 4000
npm run build             # Build all workspaces that provide a build script
npm run db:start          # Start the local Supabase stack
npm run db:stop           # Stop the local Supabase stack
npm run db:reset          # Rebuild the local database and apply seed data
npm run db:lint           # Run Supabase database lint checks
npm run lint              # Lint the repository
npm run test              # Run the automated test suite once
npm run test:watch        # Run tests while files change
npm run check             # Run linting, tests, and production builds
npm run preview:storefront
npm run preview:admin
```

## Project structure

```text
E-commerce-store/
├── apps/
│   ├── storefront/       # Customer-facing React application
│   ├── admin/            # Staff-facing React application
│   └── api/              # Express API
├── packages/             # Future shared UI, validation, and types
├── supabase/
│   ├── migrations/       # Versioned PostgreSQL schema changes
│   ├── config.toml       # Local Supabase configuration
│   └── seed.sql          # Reproducible development catalog
├── eslint.config.js      # Repository linting configuration
├── package.json          # Workspace scripts and shared tooling
└── README.md
```

## Current customer features

- Home page with category navigation
- API-backed active category navigation and category pages
- Reusable product cards
- Accessible product detail dialog
- Live variant pricing and sellable availability
- Sold-out protection and real variant identifiers in cart entries
- Loading, retry, empty, and not-found catalog states
- Persistent local cart with quantity controls and removal
- Cart totals and availability-aware quantity limits
- Required-field indicators, phone dial-code selection, and Pakistan region/city suggestions
- Pending-order confirmation with a server-generated order number
- Guest order tracking by order number and matching checkout email
- Customer fulfillment timeline for pending through delivered orders
- Copyable checkout order number and up to five recent order references stored on the same device
- Supabase email/password customer signup, sign-in, persistent sessions, and sign-out
- Password visibility control across customer signup and sign-in
- Supabase-powered customer password recovery with secure reset links and password confirmation
- Recovery-session sign-out requiring a fresh login after every successful password reset
- Polished primary and secondary account actions across authentication states
- Authenticated checkout ownership while preserving guest checkout
- Protected My Orders history with item summaries and direct tracking links
- Idempotent checkout submission with Cash on Delivery selection and confirmation
- Payment method visibility across checkout, tracking, My Orders, and admin fulfillment
- Customer discount-code preview with clear eligibility feedback and updated checkout totals
- Live region-aware shipping quotes with free-shipping progress and final checkout totals
- Live tax estimates with explicit zero-tax display and immutable final order totals
- PKR-native catalog, cart, checkout, and new-order snapshots
- Historical order totals remain formatted in their original stored currency
- Consistent responsive account and empty-state actions with accessible focus states
- Responsive layout
- Not-found handling

## Admin foundation

- Independent admin application and development server
- Responsive operations dashboard shell
- Supabase email/password sign-in
- Persistent browser sessions with token refresh
- Protected routes for inventory staff, managers, and administrators
- Customer-account access denial
- Missing-configuration and invalid-session handling
- Live dashboard product, low-stock, and open-order counts
- Product status and featured-placement controls for managers and administrators
- Atomic manager/admin product creation with an initial variant and inventory level
- Automatic slug/SKU assistance, clear inventory-code guidance, PKR pricing, and opening stock
- Sticky desktop admin navigation with a mobile-safe scrolling layout
- Selectable placeholder visuals until product image uploads are implemented
- Optional manager/admin JPEG, PNG, and WebP product image uploads up to 5 MB
- Public Supabase Storage delivery with server-only write access and safe image replacement
- Per-product admin image upload/replacement controls for existing catalog items
- Full manager/admin editing for product identity, category, slug, visibility, and selected variants
- Additional product variants with independent SKUs, PKR pricing, opening stock, and thresholds
- Safe variant deactivation and product archiving without changing historical order snapshots
- Product image removal with storage cleanup and placeholder fallback
- Current-image previews and in-context replacement/removal inside the product editor
- Viewport-safe admin grids that prevent page-level horizontal scrolling
- Protected category creation and editing with storefront visibility and display ordering
- Safe category archival blocked while active products remain, with append-only audit events
- Managed percentage and fixed-PKR discount codes with dates, minimums, caps, and usage limits
- Admin-managed nationwide and regional Pakistan shipping rules
- Admin-managed nationwide and regional tax rules with optional shipping taxation
- Inventory availability table for staff
- Validated manual stock adjustments with movement history
- Searchable order list and operational order detail views
- Controlled manager/admin fulfillment transitions
- Navigation placeholder for staff management

## API foundation

- Independent Express application
- JSON request parsing with a conservative size limit
- Configurable CORS allowlist
- Health endpoint at `GET /health`
- JSON 404 responses
- Environment template at `apps/api/.env.example`
- Validated runtime and Supabase environment configuration
- Server-only Supabase client foundation
- Bearer-token identity verification against Supabase Auth
- Database-backed staff role authorization middleware
- Protected session endpoint at `GET /api/admin/session`
- Store summary endpoint at `GET /api/admin/summary`
- Product reads and manager/admin updates under `GET/PATCH /api/admin/products`
- Atomic manager/admin product creation at `POST /api/admin/products`
- Active category options for admin forms at `GET /api/admin/categories`
- Inventory reads and append-only movement history endpoints
- Atomic stock adjustment endpoint with role checks, validation, and audit records
- Public active-category endpoint at `GET /api/catalog/categories`
- Public category products at `GET /api/catalog/categories/:categorySlug`
- Public active-product detail at `GET /api/catalog/products/:productSlug`
- Publishable-key Supabase client backed by Row Level Security for public catalog reads
- Guest order endpoint at `POST /api/checkout/orders`
- Server-authoritative prices, stock checks, and checkout validation
- Cached Pakistan region and city suggestion endpoints backed by CountriesNow
- Staff order list and detail endpoints under `GET /api/admin/orders`
- Manager/admin status transitions at `PATCH /api/admin/orders/:orderId/status`
- Privacy-preserving guest tracking at `POST /api/orders/track`
- Authenticated customer order history at `GET /api/orders/mine`
- Optional checkout bearer tokens that attach orders to the verified customer profile
- Server-enforced checkout attempt identifiers that prevent duplicate retry orders
- Provider-neutral payment method storage with Cash on Delivery enabled
- Immutable append-only audit events for checkout payment-method selection
- One-time PKR catalog migration with a fixed documented development conversion
- Atomic server-side discount validation and redemption during checkout
- Atomic shipping-rule selection and immutable per-order shipping snapshots
- Atomic tax calculation after discounts with immutable taxable-basis snapshots

## Automated quality checks

The repository includes focused tests for storefront money formatting, recent-order persistence, cart behavior, discount, shipping, and tax calculations, and database-independent API routes. Run the same verification used by CI before opening a pull request:

```bash
npm run check
```

GitHub Actions runs this command for pull requests and pushes targeting `develop` or `main`. Database-backed integration tests are intentionally deferred until an isolated test database and safe CI credentials are available.

## Supabase setup

The repository includes a local Supabase configuration, an initial commerce migration, and development seed data. Start the database and rebuild it from the committed schema with:

```bash
npm run db:start
npm run db:reset
```

To connect the API to a hosted project, create `apps/api/.env` from `.env.example` and add values from the Supabase project Connect dialog:

```text
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
```

The publishable key is intended for public clients when Row Level Security is configured correctly. The secret key bypasses Row Level Security and must only be used by the API. Never commit it, send it through chat, or expose it through a Vite environment variable.

Configure the admin browser separately by copying `apps/admin/.env.example` to `apps/admin/.env`:

```text
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_API_URL=http://localhost:4000
```

Only the publishable key belongs in the Vite application. Never add `SUPABASE_SECRET_KEY` to an admin or storefront environment variable.

Configure the storefront by copying `apps/storefront/.env.example` to `apps/storefront/.env`. The Supabase publishable values enable customer accounts; the API URL can retain its local default:

```text
VITE_API_URL=http://localhost:4000
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

The storefront never receives a Supabase secret. Customer authentication uses the publishable key, while checkout and account-order requests go through the API. Order ownership is derived only from a verified bearer token, never from a browser-supplied user ID.

For local email confirmation redirects, add `http://localhost:5173/**` under Supabase **Authentication → URL Configuration → Redirect URLs**. Keep email confirmation enabled for production. If confirmation is enabled locally, a newly registered customer must use the confirmation email before signing in.

Password recovery uses Supabase Auth email delivery and redirects customers to `http://localhost:5173/reset-password`. The existing `http://localhost:5173/**` development redirect allowlist covers this route. Add the equivalent HTTPS reset route to the Supabase redirect allowlist before deploying the storefront. Supabase's default email service is suitable only for development; configure production SMTP before relying on recovery email delivery in production.

After creating the hosted Supabase project, link and apply migrations from a trusted development machine:

```bash
npx supabase login
npx supabase link
npx supabase db push
```

Do not make production schema changes directly in the Supabase Table Editor. Add a migration, test it locally, and deploy it through the migration workflow so local and hosted histories remain synchronized.

## Database model

The initial migration defines:

- User profiles and staff roles
- Administrator-managed staff invitations, role changes, and soft access suspension
- Customer addresses
- Nested product categories
- Products, variants, attributes, and product images
- Inventory levels and append-only stock movements
- Orders and immutable order-item snapshots
- Append-only administrative audit logs
- Atomic server-only inventory adjustments that update stock and append ledger and audit records together
- Atomic guest order creation with immutable item snapshots and inventory reservations
- Enforced order lifecycle transitions that release cancelled reservations and deduct shipped stock
- Automatic profile creation, timestamps, and order numbers

All exposed tables have Row Level Security enabled. Public visitors can only read active catalog records, customers can only read their own profile, addresses, and orders, and staff reads are restricted by database roles. Privileged catalog and inventory mutations are intentionally reserved for the server API.

Public catalog availability is limited to the generated `available_quantity` column for active products and variants. On-hand quantities, reservations, thresholds, inactive inventory, and stock history remain private.

The migrations also grant the `service_role` only the table operations required by the current API. This is necessary when a hosted project is created with automatic table exposure disabled; it does not grant additional access to browser roles.

## Create the first administrator

Apply the database migration before creating users so the signup trigger can create their profile.

1. In the Supabase Dashboard, open **Authentication → Users**.
2. Create the owner's account with a verified email and strong temporary password.
3. In the SQL Editor, promote only that known account:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id
  from auth.users
  where email = 'owner@example.com'
);
```

4. Confirm exactly one row was updated.
5. Configure `apps/admin/.env`, restart `npm run dev:admin`, and sign in.

Do not add public signup to the admin portal. Additional staff users should be invited or created by an authorized administrator and assigned the minimum role they require:

- `inventory_staff` for inventory visibility and stock adjustments
- `manager` for broader store operations
- `admin` for owner-level administration

Administrators can manage these accounts from **Admin portal → Team**. Invitations use Supabase Auth's email delivery and the API-only secret key; the browser never receives privileged credentials. Add the configured `STAFF_INVITE_REDIRECT_URL` to **Authentication → URL Configuration → Redirect URLs**. Before production, use an HTTPS admin URL and configure production SMTP. The server prevents self-suspension and prevents demoting or suspending the last active administrator. Every invitation and access change is appended to the audit log.

## Admin API authentication

Admin requests must send the current Supabase access token:

```text
Authorization: Bearer <access-token>
```

The API validates the token with Supabase Auth, loads the current profile from PostgreSQL, and checks the required role on every protected request. Client-side route protection is only a user-experience layer and is never treated as sufficient authorization.

## Branching workflow

- `main` contains stable, reviewed work.
- `develop` is the integration branch for completed features.
- `feature/*` branches contain one focused implementation.

Planned feature sequence:

1. `feature/monorepo-scaffold`
2. `feature/database-schema`
3. `feature/admin-auth`
4. `feature/inventory-management`
5. `feature/customer-catalog-api`
6. `feature/cart-and-checkout`
7. `feature/order-management`
8. `feature/customer-accounts`
9. `feature/payment-integration`
10. `feature/pkr-currency`
11. `feature/product-creation`
12. `feature/automated-testing`
13. `feature/product-editing`
14. `feature/category-management`
15. `feature/discount-codes`
16. `feature/shipping-rules`
17. `feature/tax-rules`
18. `feature/password-recovery`

Feature branches should be created from the latest `develop` only when their implementation begins, then merged back after validation. This prevents later branches from starting with stale code.

## Current limitations

- Nested category navigation and multi-image galleries are not implemented
- The API requires local server-side Supabase credentials
- Cash on Delivery is enabled; online collection remains disabled until a gateway and verified webhook flow are configured
- JazzCash sandbox work is deferred because its merchant onboarding requires distinct real business and technical contacts
- Transactional order email is not implemented
- Checkout delivery locations are currently limited to Pakistan
- Administrator-managed staff invitations are not implemented yet
- Product visuals fall back to local placeholders when no uploaded image exists
- Database-backed API integration and browser end-to-end tests are not configured yet

## Seed catalog

`supabase/seed.sql` reproduces the storefront's three categories, six initial products, PKR-priced base variants, inventory levels, and initial stock ledger entries. Hosted development catalog prices were converted once at a fixed `1 USD = 280 PKR` factor; this is a data migration, not a live foreign-exchange dependency. Seed data is for local development and testing; it is not automatically deployed unless explicitly included in a database push.

## License

No license has been added yet.
