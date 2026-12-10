function extractCoords(text) {
  if (!text) return null

  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|destination|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)(-?\d+(?:\.\d+)?)/i,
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

function isAllowedGoogleMapsUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false

    const host = parsed.hostname.toLowerCase()
    if (host === 'maps.app.goo.gl') return true
    if (host === 'goo.gl' && parsed.pathname.startsWith('/maps')) return true
    if (
      (host === 'maps.google.com' || host === 'www.google.com' || host === 'google.com') &&
      parsed.pathname.startsWith('/maps')
    ) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export async function onRequestGet({ request }) {
  const { searchParams } = new URL(request.url)
  const targetUrl = searchParams.get('url')?.trim()

  if (!targetUrl || !isAllowedGoogleMapsUrl(targetUrl)) {
    return Response.json(
      { error: 'Please provide a valid Google Maps URL.' },
      { status: 400 }
    )
  }

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CozyGrad/1.0)',
      },
    })

    // 1. Check the final expanded redirect URL
    let coords = extractCoords(response.url)

    // 2. Fallback: check HTML body if coordinates are embedded in meta/script tags
    if (!coords) {
      const html = await response.text()
      coords = extractCoords(html)
    }

    if (!coords) {
      return Response.json(
        { error: 'Could not find coordinates in this link.' },
        { status: 404 }
      )
    }

    return Response.json({
      lat: coords.lat,
      lng: coords.lng,
      resolvedUrl: response.url,
    })
  } catch {
    return Response.json(
      { error: 'Failed to resolve Google Maps link.' },
      { status: 502 }
    )
  }
}