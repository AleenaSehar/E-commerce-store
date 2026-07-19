# Soleil & Sage

Soleil & Sage is a warm, modern online destination for fashion, footwear, and beauty. The front-end application is built with React and Vite and currently includes category browsing, reusable product cards, product detail dialogs, client-side routing, and a shared cart counter.

## Tech stack

- React 19
- Vite 8
- React Router 7
- Modern CSS
- ESLint 10

## Getting started

### Requirements

- Node.js 22 or newer
- npm 10 or newer

### Installation

```bash
git clone git@github.com:AleenaSehar/E-commerce-store.git
cd E-commerce-store
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Available commands

```bash
npm run dev       # Start the development server
npm run build     # Create a production build
npm run preview   # Preview the production build
npm run lint      # Run ESLint
```

## Project structure

```text
E-commerce-store/
├── public/                 # Static files served as-is
├── src/
│   ├── components/         # Reusable interface components
│   ├── context/            # Shared React state
│   ├── data/               # Product and category data
│   ├── pages/              # Route-level components
│   ├── styles/             # Global styles
│   ├── App.jsx             # Routes and application shell
│   └── main.jsx            # React entry point
├── eslint.config.js        # Linting configuration
├── index.html              # Vite HTML entry point
├── package.json            # Scripts and dependencies
└── vite.config.js          # Vite configuration
```

## Current features

- Home page with category navigation
- Category pages generated from shared product data
- Reusable product cards
- Accessible product detail dialog
- Shared cart count across routes
- Responsive layout
- Not-found page for invalid routes and categories

## Current limitations

- Cart state is not persisted after a page refresh
- Product visuals are temporary local placeholders
- There is no cart details page or checkout flow
- Product data is stored locally rather than loaded from an API
- Authentication and customer accounts are not implemented

## Planned improvements

- Add a persistent cart with quantity controls
- Add product images and richer catalog data
- Add search, filtering, and sorting
- Add product detail and cart routes
- Connect the catalog to an API or commerce backend
- Add automated component and end-to-end tests

## License

No license has been added yet.
