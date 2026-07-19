# Soleil & Sage Commerce

Soleil & Sage is a multi-application commerce project for fashion, footwear, and beauty. The repository contains a customer storefront, an operations-focused admin portal, and a backend API foundation.

## Repository status

The project is in active development. The storefront prototype is functional, while the admin and API workspaces currently provide the foundations for database, authentication, inventory, and order-management work.

## Tech stack

- React 19 and Vite 8
- React Router 7 in the storefront
- Node.js and Express 5 API
- ESLint 10
- npm workspaces
- Supabase PostgreSQL, Auth, Storage, migrations, and Row Level Security

## Applications

| Workspace | Purpose | Default URL |
| --- | --- | --- |
| `@soleil/storefront` | Customer shopping experience | `http://localhost:5173` |
| `@soleil/admin` | Staff inventory and order management | `http://localhost:5174` |
| `@soleil/api` | Secure commerce API | `http://localhost:4000` |

The admin portal is not yet connected to live data and must not be treated as production-ready.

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
- Category pages generated from shared product data
- Reusable product cards
- Accessible product detail dialog
- Shared cart count across storefront routes
- Responsive layout
- Not-found handling

## Admin foundation

- Independent admin application and development server
- Responsive operations dashboard shell
- Navigation placeholders for products, inventory, orders, and staff
- Setup guidance for the database, authentication, and inventory phases

## API foundation

- Independent Express application
- JSON request parsing with a conservative size limit
- Configurable CORS allowlist
- Health endpoint at `GET /health`
- JSON 404 responses
- Environment template at `apps/api/.env.example`
- Validated runtime and Supabase environment configuration
- Server-only Supabase client foundation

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
- Customer addresses
- Nested product categories
- Products, variants, attributes, and product images
- Inventory levels and append-only stock movements
- Orders and immutable order-item snapshots
- Append-only administrative audit logs
- Automatic profile creation, timestamps, and order numbers

All exposed tables have Row Level Security enabled. Public visitors can only read active catalog records, customers can only read their own profile, addresses, and orders, and staff reads are restricted by database roles. Privileged catalog and inventory mutations are intentionally reserved for the server API.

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
8. `feature/automated-testing`

Feature branches should be created from the latest `develop` only when their implementation begins, then merged back after validation. This prevents later branches from starting with stale code.

## Current limitations

- Product and category data still live inside the storefront
- Admin dashboard values are placeholders
- The API client is prepared but requires local Supabase credentials
- Cart state is not persisted after refresh
- There is no checkout, order flow, or staff authentication
- Product visuals are temporary local placeholders
- Automated tests are not configured

## Seed catalog

`supabase/seed.sql` reproduces the storefront's three categories, six initial products, base variants, inventory levels, and initial stock ledger entries. Seed data is for local development and testing; it is not automatically deployed unless explicitly included in a database push.

## License

No license has been added yet.
