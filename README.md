# Restaurantes Próximos

Projeto TypeScript com duas partes: uma **aplicação web** que exibe restaurantes próximos no mapa e um **bot de WhatsApp** que responde à mesma busca via mensagens.

Ambos consultam a [Overpass API](https://overpass-api.de/) (dados do OpenStreetMap) e usam a biblioteca [opening_hours](https://github.com/opening-hours/opening_hours.js) para calcular se cada restaurante está aberto no momento.

---

## Estrutura

```
.
├── src/                  # Aplicação web (Vite + TypeScript)
│   ├── main.ts           # Ponto de entrada — geolocalização e orquestração
│   ├── maps.ts           # Inicialização do mapa Leaflet e marcadores
│   ├── overpass.ts       # Consulta à Overpass API
│   └── type.ts           # Interfaces TypeScript
├── index.html
├── vite.config.ts
├── package.json
│
└── bot/                  # Bot de WhatsApp (whatsapp-web.js)
    └── src/
        ├── index.ts      # Cliente WhatsApp e lógica de mensagens
        ├── overpass.ts   # Consulta à Overpass API + geocodificação (Nominatim)
        └── types.ts      # Interfaces TypeScript
```

---

## Aplicação Web

### Como funciona

1. O navegador solicita a geolocalização do usuário.
2. Um mapa [Leaflet](https://leafletjs.com/) é renderizado centrado na posição obtida.
3. A Overpass API é consultada por restaurantes em um raio de **2 km**.
4. Cada restaurante aparece no mapa com um marcador colorido:
   - **Verde** — aberto agora
   - **Vermelho** — fechado
   - **Laranja** — horário desconhecido
5. O popup do marcador exibe nome, tipo de culinária, endereço, telefone e site.

### Instalação e execução

```bash
npm install
npm run dev
```

Acesse `http://localhost:5173` e permita o acesso à localização quando solicitado.

### Build de produção

```bash
npm run build
npm run preview
```

### Dependências principais

| Pacote | Uso |
|---|---|
| `leaflet` | Renderização de mapas |
| `opening_hours` | Cálculo de status aberto/fechado |
| `vite` | Bundler e servidor de desenvolvimento |
| `typescript` | Tipagem estática |

---

## Bot de WhatsApp

### Como funciona

1. Ao iniciar, exibe um QR code no terminal — escaneie com o WhatsApp para autenticar.
2. Apenas números listados em `ALLOWED_NUMBERS` podem usar o bot.
3. O bot responde quando o usuário menciona palavras como **"restaurante"**, **"comer"** ou **"comida"**.
4. Em seguida, aguarda que o usuário envie:
   - Uma **localização** pelo WhatsApp (📎 → Localização), ou
   - Um **endereço em texto** (ex: "Centro, Belo Horizonte").
5. O endereço em texto é geocodificado via [Nominatim](https://nominatim.openstreetmap.org/).
6. Os resultados são enviados de volta em mensagens, separados em abertos, sem horário e fechados.

### Instalação e execução

```bash
cd bot
npm install
npm run dev
```

Escaneie o QR code exibido no terminal com o aplicativo WhatsApp (Dispositivos conectados → Conectar dispositivo).

### Comandos disponíveis

| Mensagem | Ação |
|---|---|
| `restaurante` / `comer` / `comida` | Inicia a busca e pede a localização |
| `teste` | Busca restaurantes em um endereço de exemplo predefinido |

### Dependências principais

| Pacote | Uso |
|---|---|
| `whatsapp-web.js` | Automação do cliente WhatsApp |
| `qrcode-terminal` | Exibição do QR code no terminal |
| `opening_hours` | Cálculo de status aberto/fechado |
| `tsx` | Execução de TypeScript sem build |

---

## Requisitos

- Node.js 18+
- Navegador moderno com suporte a Geolocation API (para a aplicação web)
- WhatsApp instalado em um celular para escanear o QR code (para o bot)
