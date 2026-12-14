import pkg from "whatsapp-web.js"
import qrcode from "qrcode-terminal"
import { fetchRestaurants, geocode } from "./overpass"
import { Restaurant } from "./types"

const { Client, LocalAuth } = pkg

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
})

// Número próprio preenchido quando o cliente fica pronto
let myNumber = ""

// Usuários aguardando enviar localização após "restaurante"
const waitingForLocation = new Set<string>()

// Números autorizados a usar o bot
const ALLOWED_NUMBERS = new Set([
  "556791904639@c.us",   // Mato Fino
  "151844290584655@lid", // Seu número (dispositivo anterior)
  "211913820602577@lid", // Seu número (dispositivo atual)
  "558597388596@c.us",   // Aécio Cardoso
])

// Localização de exemplo para testes — mande "teste" no WhatsApp para usar
const EXAMPLE_LOCATION = "Rua H8C, São José dos Campos, São Paulo"

// Prefixos das respostas do bot — evita loop no self-chat
const BOT_PREFIXES = ["🔍", "🍽️", "📍", "✅", "❌", "😕"]

client.on("qr", (qr) => {
  console.clear()
  console.log("Escaneie o QR code abaixo com seu WhatsApp:\n")
  qrcode.generate(qr, { small: true })
})

client.on("ready", async () => {
  myNumber = client.info.wid._serialized
  ALLOWED_NUMBERS.add(myNumber)
  console.log(`✅ Bot conectado! Número: ${myNumber}`)
  console.log(`📋 Números autorizados: ${[...ALLOWED_NUMBERS].join(", ")}`)

  // Roda automaticamente ao conectar — remova se não quiser
  await runTest()
})

async function runTest(): Promise<void> {
  console.log(`\n[TESTE LOCAL] buscando restaurantes em: "${EXAMPLE_LOCATION}"`)
  try {
    const { lat, lon } = await geocode(EXAMPLE_LOCATION)
    console.log(`[TESTE LOCAL] coordenadas: lat=${lat} lon=${lon}`)
    const restaurants = await fetchRestaurants(lat, lon)
    const open = restaurants.filter((r) => r.isOpenNow === true)
    console.log(`[TESTE LOCAL] ${restaurants.length} restaurantes | ${open.length} abertos agora`)
    console.table(open.map((r) => ({
      nome: r.name,
      culinária: r.cuisine ?? "—",
      horário: r.openingHours ?? "—",
      telefone: r.phone ?? "—",
    })))
  } catch (err) {
    console.error("[TESTE LOCAL] erro:", err)
  }
}

client.on("message", async (msg) => {
  console.log(`[MSG] from=${msg.from} | type=${msg.type} | body="${msg.body.slice(0, 60)}"`)

  if (!ALLOWED_NUMBERS.has(msg.from)) {
    console.log(`[SKIP] número não autorizado: ${msg.from}`)
    return
  }

  if (BOT_PREFIXES.some((prefix) => msg.body.startsWith(prefix))) {
    console.log("[SKIP] resposta do próprio bot, ignorando para evitar loop")
    return
  }

  console.log("[OK] mensagem autorizada, processando...")
  const body = msg.body.toLowerCase()

  if (body === "teste") {
    console.log(`[TESTE] usando localização de exemplo: "${EXAMPLE_LOCATION}"`)
    await msg.reply(`🔍 Buscando restaurantes em: *${EXAMPLE_LOCATION}*...`)
    try {
      const { lat, lon } = await geocode(EXAMPLE_LOCATION)
      console.log(`[GEOCODE] lat=${lat} lon=${lon}`)
      const restaurants = await fetchRestaurants(lat, lon)
      console.log(`[OVERPASS] ${restaurants.length} restaurantes encontrados`)
      for (const m of buildMessages(restaurants)) await msg.reply(m)
      console.log("[OK] resposta de teste enviada")
    } catch (err) {
      console.error("[ERRO] falha no teste:", err)
      await msg.reply("❌ Erro ao buscar localização de exemplo. Tente novamente.")
    }
    return
  }

  if (body.includes("restaurante") || body.includes("comer") || body.includes("comida")) {
    console.log(`[AGUARDANDO] ${msg.from} deve enviar localização`)
    waitingForLocation.add(msg.from)
    await msg.reply(
      "📍 Compartilhe sua *localização* e vou buscar os restaurantes mais próximos!\n\n" +
      "Como compartilhar: clique no 📎 → *Localização* → *Compartilhar localização atual*\n\n" +
      "_Ou mande um endereço ou cidade. Ex: Belo Horizonte_",
    )
    return
  }

  // Só processa localização se o usuário mandou "restaurante" antes
  if (!waitingForLocation.has(msg.from)) {
    console.log("[SKIP] usuário não iniciou com restaurante")
    return
  }

  waitingForLocation.delete(msg.from)

  if (msg.type === "location") {
    console.log("[LOCATION] objeto completo:", JSON.stringify(msg.location, null, 2))
    const lat = parseFloat(msg.location.latitude)
    const lon = parseFloat(msg.location.longitude)
    await msg.reply("🔍 Buscando restaurantes próximos...")
    try {
      const restaurants = await fetchRestaurants(lat, lon)
      console.log(`[OVERPASS] ${restaurants.length} restaurantes encontrados`)
      for (const m of buildMessages(restaurants)) await msg.reply(m)
      console.log("[OK] resposta enviada com sucesso")
    } catch (err) {
      console.error("[ERRO] falha na Overpass API:", err)
      await msg.reply("❌ Erro ao buscar restaurantes. Tente novamente.")
    }
    return
  }

  // Texto enviado após "restaurante" → tenta geocodar
  console.log(`[ENDEREÇO] geocodando: "${msg.body}"`)
  await msg.reply(`🔍 Buscando restaurantes perto de: *${msg.body}*...`)
  try {
    const { lat, lon } = await geocode(msg.body)
    console.log(`[GEOCODE] lat=${lat} lon=${lon}`)
    const restaurants = await fetchRestaurants(lat, lon)
    console.log(`[OVERPASS] ${restaurants.length} restaurantes encontrados`)
    for (const m of buildMessages(restaurants)) await msg.reply(m)
    console.log("[OK] resposta enviada")
  } catch (err) {
    console.error("[ERRO] geocode falhou:", err)
    await msg.reply("❌ Localização não encontrada. Tente ser mais específico.\n_Ex: Centro, Belo Horizonte_")
  }
})

const CHUNK_SIZE = 10

function buildMessages(restaurants: Restaurant[]): string[] {
  if (restaurants.length === 0) {
    return ["😕 Nenhum restaurante encontrado no raio de 2km."]
  }

  const open = restaurants.filter((r) => r.isOpenNow === true)
  const unknown = restaurants.filter((r) => r.isOpenNow === null || r.isOpenNow === undefined)
  const closed = restaurants.filter((r) => r.isOpenNow === false)

  const messages: string[] = []

  // Resumo
  messages.push(
    `🍽️ *Restaurantes próximos* — ${restaurants.length} encontrados\n` +
    `✅ Abertos: ${open.length} | ❓ Sem horário: ${unknown.length} | 🔴 Fechados: ${closed.length}`,
  )

  // Abertos em chunks
  if (open.length > 0) {
    for (let i = 0; i < open.length; i += CHUNK_SIZE) {
      const chunk = open.slice(i, i + CHUNK_SIZE)
      const header = i === 0 ? `✅ *Abertos agora (${open.length}):*\n` : `✅ *Abertos — continuação:*\n`
      messages.push(header + chunk.map((r, j) => formatRestaurant(i + j + 1, r)).join("\n"))
    }
  }

  // Sem horário em chunks
  if (unknown.length > 0) {
    for (let i = 0; i < unknown.length; i += CHUNK_SIZE) {
      const chunk = unknown.slice(i, i + CHUNK_SIZE)
      const header = i === 0 ? `❓ *Sem info de horário (${unknown.length}):*\n` : `❓ *Sem horário — continuação:*\n`
      messages.push(header + chunk.map((r, j) => formatRestaurant(i + j + 1, r)).join("\n"))
    }
  }

  if (closed.length > 0) {
    messages.push(`🔴 *Fechados agora: ${closed.length}*`)
  }

  return messages
}

function formatRestaurant(index: number, r: Restaurant): string {
  const lines = [`${index}. *${r.name}*`]
  if (r.cuisine) lines.push(`   🍴 ${r.cuisine}`)
  if (r.openingHours) lines.push(`   ⏰ ${r.openingHours}`)
  if (r.phone) lines.push(`   📞 ${r.phone}`)
  if (r.website) lines.push(`   🌐 ${r.website}`)
  return lines.join("\n")
}

client.initialize()
