import "leaflet/dist/leaflet.css"
import { initMap, addUserMarker, addRestaurantMarkers } from "./maps"
import { fetchRestaurants } from "./overpass"

const status = document.getElementById("status")!

function showStatus(message: string): void {
  status.textContent = message
}

function hideStatus(): void {
  status.style.display = "none"
}

async function start(lat: number, lon: number): Promise<void> {
  const map = initMap("map", lat, lon)
  addUserMarker(map, lat, lon)

  showStatus("Buscando restaurantes próximos...")

  try {
    const restaurants = await fetchRestaurants(lat, lon)
    addRestaurantMarkers(map, restaurants)

    const open = restaurants.filter((r) => r.isOpenNow === true)
    console.log(`%c${open.length} restaurantes abertos agora:`, "color: green; font-weight: bold")
    console.table(open.map((r) => ({
      nome: r.name,
      culinária: r.cuisine ?? "—",
      horário: r.openingHours ?? "—",
      telefone: r.phone ?? "—",
      site: r.website ?? "—",
    })))

    if (restaurants.length === 0) {
      showStatus("Nenhum restaurante encontrado no raio de 2km.")
    } else {
      showStatus(`${restaurants.length} restaurantes encontrados.`)
      setTimeout(hideStatus, 3000)
    }
  } catch {
    showStatus("Erro ao buscar restaurantes. Tente novamente.")
  }
}

showStatus("Obtendo sua localização...")

navigator.geolocation.getCurrentPosition(
  (position) => {
    const { latitude, longitude } = position.coords
    start(latitude, longitude)
  },
  () => {
    showStatus("Permissão de localização negada. Habilite o GPS e recarregue a página.")
  },
)