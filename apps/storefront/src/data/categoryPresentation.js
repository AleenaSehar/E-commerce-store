const categoryPresentation = {
  shoes: { icon: '👟', accent: 'coral' },
  clothes: { icon: '👕', accent: 'blue' },
  beauty: { icon: '✨', accent: 'violet' },
}

const fallbackPresentation = { icon: '✦', accent: 'sage' }

export function presentCategory(category) {
  return { ...category, ...(categoryPresentation[category.slug] || fallbackPresentation) }
}
