import { Router } from 'express'
import { z } from 'zod'

export const locationsRouter = Router()

const providerBaseUrl = 'https://countriesnow.space/api/v0.1/countries'
const cacheTtlMs = 24 * 60 * 60 * 1000
const fallbackCacheTtlMs = 10 * 60 * 1000
const pakistanRegions = [
  'Azad Kashmir',
  'Balochistan',
  'Federally Administered Tribal Areas',
  'Gilgit-Baltistan',
  'Islamabad Capital Territory',
  'Khyber Pakhtunkhwa',
  'Punjab',
  'Sindh',
]
const pakistanCities = {
  'azad kashmir': ['Bagh', 'Kotli', 'Mirpur', 'Muzaffarabad', 'Rawalakot'],
  balochistan: ['Chaman', 'Gwadar', 'Khuzdar', 'Quetta', 'Sibi', 'Turbat'],
  'federally administered tribal areas': ['Khar', 'Miranshah', 'Parachinar', 'Wana'],
  'gilgit-baltistan': ['Chilas', 'Gilgit', 'Hunza', 'Skardu'],
  'islamabad capital territory': ['Islamabad'],
  'khyber pakhtunkhwa': [
    'Abbottabad',
    'Bannu',
    'Dera Ismail Khan',
    'Kohat',
    'Mardan',
    'Mingora',
    'Peshawar',
  ],
  punjab: [
    'Bahawalpur',
    'Faisalabad',
    'Gujranwala',
    'Gujrat',
    'Jhelum',
    'Lahore',
    'Multan',
    'Rawalpindi',
    'Sargodha',
    'Sheikhupura',
    'Sialkot',
  ],
  sindh: ['Hyderabad', 'Karachi', 'Larkana', 'Mirpur Khas', 'Nawabshah', 'Sukkur', 'Thatta'],
}

let regionsCache = null
const citiesCache = new Map()

const searchSchema = z.object({
  query: z.string().trim().max(100).optional().default(''),
})

const citySearchSchema = searchSchema.extend({
  region: z.string().trim().min(2).max(100),
})

function isFresh(cacheEntry) {
  return cacheEntry && Date.now() - cacheEntry.createdAt < cacheTtlMs
}

function filterLocations(locations, query) {
  const normalizedQuery = query.toLocaleLowerCase()
  return locations
    .filter((location) => location.toLocaleLowerCase().includes(normalizedQuery))
    .slice(0, 100)
}

async function fetchLocationData(path) {
  const response = await fetch(`${providerBaseUrl}${path}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(3500),
  })

  if (!response.ok) {
    throw new Error(`Location provider returned ${response.status}`)
  }

  const payload = await response.json()
  if (payload.error) {
    throw new Error(payload.msg || 'Location provider rejected the request')
  }

  return payload.data
}

locationsRouter.get('/regions', async (request, response) => {
  const parsed = searchSchema.safeParse(request.query)
  if (!parsed.success) {
    response.status(400).json({ error: 'The region search is invalid' })
    return
  }

  let regions = regionsCache?.values || pakistanRegions
  let source = isFresh(regionsCache) ? 'cache' : 'fallback'

  if (!isFresh(regionsCache)) {
    try {
      const data = await fetchLocationData('/states/q?country=Pakistan')
      regions = data.states.map((state) => state.name).sort()
      regionsCache = { createdAt: Date.now(), values: regions }
      source = 'provider'
    } catch (error) {
      console.error('Region provider unavailable; using fallback regions', error)
      regionsCache = {
        createdAt: Date.now() - cacheTtlMs + fallbackCacheTtlMs,
        values: pakistanRegions,
      }
    }
  }

  response.json({ regions: filterLocations(regions, parsed.data.query), source })
})

locationsRouter.get('/cities', async (request, response) => {
  const parsed = citySearchSchema.safeParse(request.query)
  if (!parsed.success) {
    response.status(400).json({ error: 'Select a valid region before searching for a city' })
    return
  }

  const cacheKey = parsed.data.region.toLocaleLowerCase()
  const cached = citiesCache.get(cacheKey)
  let cities = cached?.values || pakistanCities[cacheKey] || []
  let source = isFresh(cached) ? 'cache' : cities.length > 0 ? 'fallback' : 'manual'

  if (!isFresh(cached)) {
    try {
      const data = await fetchLocationData(
        `/state/cities/q?country=Pakistan&state=${encodeURIComponent(parsed.data.region)}`,
      )
      cities = [...new Set(data)].sort()
      citiesCache.set(cacheKey, { createdAt: Date.now(), values: cities })
      source = 'provider'
    } catch (error) {
      console.error('City provider unavailable; allowing manual city entry', error)
      if (cities.length > 0) {
        citiesCache.set(cacheKey, {
          createdAt: Date.now() - cacheTtlMs + fallbackCacheTtlMs,
          values: cities,
        })
      }
    }
  }

  response.json({ cities: filterLocations(cities, parsed.data.query), source })
})
