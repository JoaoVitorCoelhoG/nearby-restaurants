export interface Restaurant {
  id: number
  name: string
  lat: number
  lon: number
  cuisine?: string
  phone?: string
  website?: string
  openingHours?: string
  isOpenNow?: boolean | null
}