/**
 * Calculates great-circle distance in kilometers using the Haversine formula.
 * Returns a number rounded to 1 decimal place, or null if coordinates are invalid.
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const values = [lat1, lon1, lat2, lon2].map(Number)
  if (values.some((v) => !Number.isFinite(v))) return null

  const [la1, lo1, la2, lo2] = values
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371 // Earth radius in km

  const dLat = toRad(la2 - la1)
  const dLon = toRad(lo2 - lo1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(la1)) *
      Math.cos(toRad(la2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c * 10) / 10
}

/**
 * Extracts { lat, lng } from a Google Maps URL or raw "lat, lng" string.
 * Checks exact pin markers (!3d...!4d...) before viewport (@lat,lng) or query params.
 */
export function parseCoordsFromMapsInput(input) {
  if (!input || typeof input !== 'string') return null
  const text = input.trim()

  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination|center)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/,
  ]

  for (const regex of patterns) {
    const match = text.match(regex)
    if (match) {
      const lat = parseFloat(match[1])
      const lng = parseFloat(match[2])
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return { lat, lng }
      }
    }
  }

  return null
}

/**
 * Returns dynamic distance from userLocation when both userLocation and listing
 * coordinates exist; otherwise falls back to the publisher's default distance_km.
 */
export function getListingDistance(listing, userLocation) {
  const hasListingCoords =
    listing?.latitude !== null &&
    listing?.latitude !== undefined &&
    listing?.longitude !== null &&
    listing?.longitude !== undefined &&
    Number.isFinite(Number(listing.latitude)) &&
    Number.isFinite(Number(listing.longitude))

  if (userLocation?.lat != null && userLocation?.lng != null && hasListingCoords) {
    const km = calculateDistanceKm(
      userLocation.lat,
      userLocation.lng,
      listing.latitude,
      listing.longitude
    )
    if (km !== null) {
      return {
        km,
        label: `${km.toFixed(1)} km from you`,
        isLive: true,
      }
    }
  }

  const fallbackKm =
    listing?.distance_km !== null &&
    listing?.distance_km !== undefined &&
    listing?.distance_km !== ''
      ? Number(listing.distance_km)
      : null

  const landmark = listing?.location_name?.trim()

  if (fallbackKm !== null && Number.isFinite(fallbackKm)) {
    return {
      km: fallbackKm,
      label: landmark
        ? `${fallbackKm} km from ${landmark}`
        : `${fallbackKm} km away`,
      isLive: false,
    }
  }

  return {
    km: Number.POSITIVE_INFINITY,
    label: landmark || 'Distance not specified',
    isLive: false,
  }
}