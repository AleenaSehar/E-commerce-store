# E-Commerce Store

A simple front-end e-commerce prototype built with HTML, CSS, and vanilla JavaScript. The store includes category pages for shoes, clothes, and beauty products, along with product previews and a basic cart counter.

## Features

- Browse products by category
- Open product details in a modal
- Add products to a cart counter
- Responsive product and category layouts
- No build tools or dependencies required

## Technologies

- HTML5
- CSS3
- JavaScript

## Run locally

Clone the repository and open `index.html` in a browser:

```bash
git clone git@github.com:AleenaSehar/E-commerce-store.git
cd E-commerce-store
```

For a better local development experience, serve the project with a simple web server. For example, if Python is installed:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Project structure

```text
E-commerce-store/
├── index.html       # Store homepage and category navigation
├── shoes.html       # Shoes catalog
├── clothes.html     # Clothes catalog
├── beauty.html      # Beauty products catalog
├── styles.css       # Shared styling
├── script.js        # Product modal and cart behavior
└── project.md       # Original project notes and image references
```

## Current status

This project is an early prototype. Product data is currently written directly in the HTML, some images are placeholders or externally hosted, and the cart is reset when the page changes or reloads.

## Planned improvements

- Organize assets and source files into a clearer structure
- Replace placeholder and externally hosted images with local assets
- Store product data in a reusable JavaScript data source
- Persist cart contents between pages
- Improve navigation, accessibility, and responsive design
- Add checkout and product search/filtering

## License

No license has been added yet.
