export interface Restaurant {
    id: number
    name: string
    lat: number
    lon: number
    cuisine?: string
    address?: string
    phone?: string
    website?: string
    openingHours?: string
    isOpenNow?: boolean | null  // null = sem dados de horário
}

export interface UserLocation {
    lat: number
    lon: number
}