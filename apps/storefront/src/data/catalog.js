export const categories = [
  {
    slug: 'shoes',
    name: 'Shoes',
    description: 'Everyday comfort and statement styles for every step.',
    icon: '👟',
    accent: 'coral',
  },
  {
    slug: 'clothes',
    name: 'Clothes',
    description: 'Versatile wardrobe pieces designed for daily life.',
    icon: '👕',
    accent: 'blue',
  },
  {
    slug: 'beauty',
    name: 'Beauty',
    description: 'Simple essentials for a thoughtful self-care routine.',
    icon: '✨',
    accent: 'violet',
  },
]

export const products = [
  {
    id: 'shoe-01',
    category: 'shoes',
    name: 'Everyday Runner',
    description: 'A lightweight sneaker made for busy days and long walks.',
    price: 50,
    icon: '👟',
  },
  {
    id: 'shoe-02',
    category: 'shoes',
    name: 'Street High-Top',
    description: 'A comfortable high-top with a clean, versatile silhouette.',
    price: 70,
    icon: '👞',
  },
  {
    id: 'clothing-01',
    category: 'clothes',
    name: 'Essential Tee',
    description: 'A soft everyday T-shirt with a relaxed, easy fit.',
    price: 30,
    icon: '👕',
  },
  {
    id: 'clothing-02',
    category: 'clothes',
    name: 'Classic Jacket',
    description: 'A lightweight layer designed for changing weather.',
    price: 40,
    icon: '🧥',
  },
  {
    id: 'beauty-01',
    category: 'beauty',
    name: 'Daily Glow Serum',
    description: 'A lightweight serum for a fresh, hydrated finish.',
    price: 20,
    icon: '🧴',
  },
  {
    id: 'beauty-02',
    category: 'beauty',
    name: 'Soft Tint Balm',
    description: 'A moisturizing balm with a subtle, buildable tint.',
    price: 25,
    icon: '💄',
  },
]

export function getCategory(slug) {
  return categories.find((category) => category.slug === slug)
}

export function getProductsByCategory(slug) {
  return products.filter((product) => product.category === slug)
}
