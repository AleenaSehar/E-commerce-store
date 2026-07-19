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
- Supabase and PostgreSQL planned for persistence and authentication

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

## Supabase setup

Supabase is not connected yet. During the database phase, create `apps/api/.env` from `.env.example` and provide these values locally:

```text
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

The project URL and anonymous key are safe for browser use when Row Level Security is configured correctly. The service-role key bypasses Row Level Security and must only be used by the API; never commit it or expose it through a Vite environment variable.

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
- The API has no database connection or protected routes
- Cart state is not persisted after refresh
- There is no checkout, order flow, or staff authentication
- Product visuals are temporary local placeholders
- Automated tests are not configured

## Planned domain model

The database phase will define profiles, roles, categories, products, product variants, inventory, stock movements, orders, order items, addresses, and audit records before either portal begins writing live data.

## License

No license has been added yet.
