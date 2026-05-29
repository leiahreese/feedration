# 🐔 FeedRation Monitor

Automated feed and water dispenser for broiler chickens. An ESP32 detects chicken weight, determines the growth stage, and dispenses the right amount of feed and water — then sends data to a cloud dashboard via MQTT and Firebase.

---

## How It Works

```
ESP32 (sensors) → MQTT (HiveMQ) → Node.js Backend → Firebase → React Dashboard
```

The ESP32 weighs the chicken, picks a stage (Starter / Grower / Finisher), opens the feed servo and water pump for the correct amount, then publishes everything to the backend.

| Stage | Weight | Feed/day | Water/day |
|---|---|---|---|
| STARTER | 50–600 g | 30 g | 60 mL |
| GROWER | 600–1200 g | 70 g | 115 mL |
| FINISHER | 1200–2500 g | 130 g | 205 mL |

---

## Hardware

| Component | Pin(s) |
|---|---|
| HX711 (chicken weight) | DOUT 32, SCK 33 |
| HX711 (feed weight) | DOUT 26, SCK 27 |
| Servo (feed gate) | 18 |
| Relay (water pump) | 19 |
| HC-SR04 (water level) | TRIG 17, ECHO 16 |

---

## Setup

### 1. ESP32
Install these libraries in Arduino IDE: `HX711`, `ESP32Servo`, `PubSubClient`, `ArduinoJson`.

Run the calibration sketch first to store scale factors in Preferences, then fill in your credentials in the sketch:
```cpp
const char* WIFI_SSID  = "your_wifi";
const char* MQTT_HOST  = "your_cluster.hivemq.cloud";
const char* MQTT_USER  = "your_user";
const char* MQTT_PASS  = "your_pass";
```

### 2. Backend
```bash
cd backend
cp .env.example .env   # fill in Firebase URL + MQTT credentials
npm install
node server.js
```

### 3. Frontend
```bash
cd frontend
pnpm install
pnpm dev
```
Set `VITE_API_BASE=http://localhost:3000` in the frontend `.env`.

---

## API Endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/api/latest` | Latest sensor snapshot |
| GET | `/api/history?limit=50` | Log history, newest first |
| GET | `/api/alerts` | Feed/water alert events |
| GET | `/api/stage-history` | Readings grouped by stage |
| POST | `/api/refill` | Mark feed container as refilled |

---

## ⚠️ Security

**Do not commit these files to Git:**
- `.env`
- `serviceAccountKey.json`

Add them to `.gitignore`. Only `.env.example` should be committed.
