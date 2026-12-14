import { Restaurant } from "./type"
import OpeningHours from "opening_hours"

function parseIsOpen(openingHoursStr?: string): boolean | null {
    if (!openingHoursStr) return null
    try {
        const oh = new OpeningHours(openingHoursStr)
        return oh.getState()
    } catch {
        return null
    }
}

export async function fetchRestaurants(
    lat:number, 
    lng:number,
    radiusMeters = 2000): Promise<Restaurant[]>{
        
        const query = `
            [out:json][timeout:25];
            (
                node["amenity"="restaurant"](around:${radiusMeters},${lat},${lng});
                way["amenity"="restaurant"](around:${radiusMeters},${lat},${lng});
            );
            out center;
        `
        const response = await fetch("https://overpass-api.de/api/interpreter",{
            method: "POST",
            body: query,
        })

        if (!response.ok){
            throw new Error (`Overpass error: ${response.status}`)
        }

        const data = await response.json()

        return data.elements.map((el: any): Restaurant => ({
            id: el.id,
            name: el.tags?.name ?? "Sem nome",
            lat: el.lat ?? el.center?.lat,
            lon: el.lon ?? el.center?.lon,
            cuisine: el.tags?.cuisine,
            phone: el.tags?.phone,
            website: el.tags?.website,
            openingHours: el.tags?.opening_hours,
            isOpenNow: parseIsOpen(el.tags?.opening_hours),
        }))
    };
