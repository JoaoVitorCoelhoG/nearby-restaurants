import L from "leaflet";
import { Restaurant } from "./type";

export function initMap(containerID: string, lat: number, lon: number): L.Map {
  const map = L.map(containerID).setView([lat, lon], 15);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  return map;
}

export function addUserMarker(map: L.Map, lat: number, lon: number): void {
  const blueIcon = L.icon({
    iconUrl:
      "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  });

  L.marker([lat, lon], { icon: blueIcon })
    .addTo(map)
    .bindPopup("Você está aqui")
    .openPopup();
}

const BASE =
  "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img"
const SHADOW = "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png"
const ICON_SIZE: L.PointExpression = [25, 41]
const ICON_ANCHOR: L.PointExpression = [12, 41]
const POPUP_ANCHOR: L.PointExpression = [1, -34]
const SHADOW_SIZE: L.PointExpression = [41, 41]

function makeIcon(color: string): L.Icon {
  return L.icon({
    iconUrl: `${BASE}/marker-icon-${color}.png`,
    shadowUrl: SHADOW,
    iconSize: ICON_SIZE,
    iconAnchor: ICON_ANCHOR,
    popupAnchor: POPUP_ANCHOR,
    shadowSize: SHADOW_SIZE,
  })
}

const iconOpen = makeIcon("green")
const iconClosed = makeIcon("red")
const iconUnknown = makeIcon("orange")

function openStatusBadge(isOpenNow: boolean | null | undefined): string {
  if (isOpenNow === true)
    return '<span style="color:green;font-weight:bold">● Aberto agora</span>'
  if (isOpenNow === false)
    return '<span style="color:red;font-weight:bold">● Fechado</span>'
  return '<span style="color:gray">● Horário desconhecido</span>'
}

export function addRestaurantMarkers(
  map: L.Map,
  restaurants: Restaurant[],
): void {
  for (const restaurant of restaurants) {
    const lines: string[] = [
      `<strong>${restaurant.name}</strong>`,
      openStatusBadge(restaurant.isOpenNow),
    ]

    if (restaurant.cuisine) lines.push(`Culinária: ${restaurant.cuisine}`)
    if (restaurant.address) lines.push(`Endereço: ${restaurant.address}`)
    if (restaurant.phone) lines.push(`Telefone: ${restaurant.phone}`)
    if (restaurant.openingHours)
      lines.push(`Horário: ${restaurant.openingHours}`)
    if (restaurant.website)
      lines.push(`<a href="${restaurant.website}" target="_blank">Site</a>`)

    const icon =
      restaurant.isOpenNow === true
        ? iconOpen
        : restaurant.isOpenNow === false
          ? iconClosed
          : iconUnknown

    L.marker([restaurant.lat, restaurant.lon], { icon })
      .addTo(map)
      .bindPopup(lines.join("<br>"))
  }
}
