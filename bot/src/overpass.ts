import { request } from "https"
import { Restaurant } from "./types"
import OpeningHours from "opening_hours"

function httpsPost(hostname: string, path: string, body: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname,
        path,
        method: "POST",
        family: 4, // força IPv4 — IPv6 é ENETUNREACH nesse ambiente
        timeout: 30000,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(body),
          "Accept": "*/*",
          "User-Agent": "mostrar-mapa-bot/1.0",
        },
      },
      (res) => {
        let data = ""
        res.on("data", (chunk) => (data += chunk))
        res.on("end", () => {
          if (res.statusCode !== 200) {
            reject(new Error(`Overpass error: ${res.statusCode} — ${data.slice(0, 300)}`))
          } else {
            resolve(data)
          }
        })
      },
    )
    req.on("timeout", () => {
      req.destroy()
      reject(new Error("Overpass timeout — servidor demorou mais de 30s"))
    })
    req.on("error", reject)
    req.write(body)
    req.end()
  })
}

function parseIsOpen(openingHoursStr?: string): boolean | null {
  if (!openingHoursStr) return null
  try {
    const oh = new OpeningHours(openingHoursStr)
    return oh.getState()
  } catch {
    return null
  }
}

async function nominatim(query: string): Promise<{ lat: number; lon: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`
  const response = await fetch(url, { headers: { "User-Agent": "mostrar-mapa-bot/1.0" } })
  if (!response.ok) throw new Error(`Nominatim error: ${response.status}`)
  const data = await response.json()
  if (!data.length) return null
  return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) }
}

export async function geocode(address: string): Promise<{ lat: number; lon: number }> {
  // Tenta o endereço completo
  const full = await nominatim(address)
  if (full) return full

  // Fallback: remove a rua e tenta só cidade/bairro
  const parts = address.split(",").map((p) => p.trim())
  for (let i = 1; i < parts.length; i++) {
    const fallback = parts.slice(i).join(", ")
    console.log(`[GEOCODE] fallback tentando: "${fallback}"`)
    const result = await nominatim(fallback)
    if (result) {
      console.log(`[GEOCODE] encontrado via fallback: "${fallback}"`)
      return result
    }
  }

  throw new Error(`Endereço não encontrado: "${address}"`)
}

export async function fetchRestaurants(
  lat: number,
  lon: number,
  radiusMeters = 2000,
): Promise<Restaurant[]> {
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"="restaurant"](around:${radiusMeters},${lat},${lon});
      way["amenity"="restaurant"](around:${radiusMeters},${lat},${lon});
    );
    out center;
  `

  const raw = await httpsPost(
    "overpass-api.de",
    "/api/interpreter",
    `data=${encodeURIComponent(query.trim())}`,
  )

  const data = JSON.parse(raw)

  return data.elements.map((el: any): Restaurant => ({
    id: el.id,
    name: el.tags?.name ?? "Sem nome",
    lat: el.lat ?? el.center?.lat,
    lon: el.lon ?? el.center?.lon,
    cuisine: el.tags?.cuisine,
    phone: el.tags?.phone ?? el.tags?.["contact:phone"],
    website: el.tags?.website ?? el.tags?.["contact:website"],
    openingHours: el.tags?.opening_hours,
    isOpenNow: parseIsOpen(el.tags?.opening_hours),
  }))
}