// ============================================================
//  FeedRation Monitor — Node.js Backend  (server.js)
//  MQTT subscriber → Firebase writer + REST API for frontend
//
//  Frontend calls:
//    GET  /api/latest          → most recent reading
//    GET  /api/history?limit=N → last N log entries (newest first)
//    GET  /api/alerts          → entries where an alert was active
//    GET  /api/stage-history   → readings grouped by Broiler stage
//    POST /api/refill          → mark container as refilled (resets feed %)
//
//  Setup:
//    1. npm install
//    2. cp .env.example .env  → fill in credentials
//    3. Put serviceAccountKey.json in this folder
//    4. node server.js
// ============================================================

require("dotenv").config();
const express = require("express");
const mqtt    = require("mqtt");
const admin   = require("firebase-admin");
const cors    = require("cors");

// ─── Firebase ────────────────────────────────────────────────
const serviceAccount = require("./serviceAccountKey.json");
admin.initializeApp({
  credential:  admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DB_URL,
});
const db = admin.database();
console.log("[Firebase] Initialized.");

// In-memory cache of the latest reading
// (so /api/latest responds instantly even if Firebase is slow)
let latestReading = null;

// ─── Express ─────────────────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin:  process.env.FRONTEND_ORIGIN || "*",
  methods: ["GET", "POST"],
}));
app.use(express.json());

// ── GET /api/latest ──────────────────────────────────────────
app.get("/api/latest", async (req, res) => {
  if (latestReading) return res.json(latestReading);
  try {
    const snap = await db.ref("feedration/latest").once("value");
    res.json(snap.val() || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/history?limit=50 ────────────────────────────────
app.get("/api/history", async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 500);
  try {
    const snap = await db.ref("feedration/logs")
      .orderByChild("timestamp")
      .limitToLast(limit)
      .once("value");
    const logs = [];
    snap.forEach(child => logs.push(child.val()));
    res.json(logs.reverse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/alerts ──────────────────────────────────────────
// BUG FIX: field names now match ESP32 payload (alertFeed / alertWater)
app.get("/api/alerts", async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 100, 500);
  try {
    const snap = await db.ref("feedration/logs")
      .orderByChild("timestamp")
      .limitToLast(limit)
      .once("value");
    const alerts = [];
    snap.forEach(child => {
      const v = child.val();
      // Match the exact field names the ESP32 publishes
      if (v.alertFeed || v.alertWater) alerts.push(v);
    });
    res.json(alerts.reverse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/stage-history ───────────────────────────────────
app.get("/api/stage-history", async (req, res) => {
  try {
    const snap = await db.ref("feedration/logs")
      .orderByChild("timestamp")
      .limitToLast(200)
      .once("value");
    const byStage = { STARTER: [], GROWER: [], FINISHER: [] };
    snap.forEach(child => {
      const v = child.val();
      if (v.stage && byStage[v.stage]) byStage[v.stage].push(v);
    });
    res.json(byStage);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/refill ─────────────────────────────────────────
app.post("/api/refill", async (req, res) => {
  const CONTAINER_GRAMS = 30000; // 30 kg
  const timestamp = Date.now();
  const record = {
    timestamp,
    isoTime:           new Date(timestamp).toISOString(),
    feedWeightGrams:   CONTAINER_GRAMS,
    feedPercent:       100,
    waterLevelRaw:     latestReading?.waterLevelRaw    || 0,
    chickWeightGrams:  latestReading?.chickWeightGrams || 0,
    stage:             latestReading?.stage            || "STARTER",
    alertFeed:         false,
    alertWater:        false,
    targetFeedGrams:   latestReading?.targetFeedGrams  || 0,
    targetWaterML:     latestReading?.targetWaterML    || 0,
    eventType:         "Refilled",
  };
  try {
    await db.ref("feedration/latest").set(record);
    await db.ref("feedration/logs").push(record);
    latestReading = record;
    res.json({ ok: true, record });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`[HTTP] REST API listening on http://localhost:${PORT}`);
  console.log(`        GET  /api/latest`);
  console.log(`        GET  /api/history?limit=50`);
  console.log(`        GET  /api/alerts`);
  console.log(`        GET  /api/stage-history`);
  console.log(`        POST /api/refill`);
});

// ─── MQTT Client ─────────────────────────────────────────────
const MQTT_OPTIONS = {
  host:            process.env.MQTT_HOST,
  port:            parseInt(process.env.MQTT_PORT) || 8883,
  protocol:        "mqtts",
  username:        process.env.MQTT_USER,
  password:        process.env.MQTT_PASS,
  clientId:        "feedration-nodejs-backend",
  reconnectPeriod: 5000,
  keepalive:       60,
};

const mqttClient = mqtt.connect(MQTT_OPTIONS);

const TOPICS = [
  "feedration/feed",
  "feedration/water",
  "feedration/weight",
  "feedration/status",
];

mqttClient.on("connect", () => {
  console.log("[MQTT] Connected to HiveMQ.");
  mqttClient.subscribe(TOPICS, err => {
    if (err) console.error("[MQTT] Subscribe error:", err.message);
    else     console.log("[MQTT] Subscribed:", TOPICS.join(", "));
  });
});

mqttClient.on("error",     err => console.error("[MQTT] Error:",       err.message));
mqttClient.on("reconnect", ()  => console.log  ("[MQTT] Reconnecting..."));

mqttClient.on("message", async (topic, message) => {
  let payload;
  try { payload = JSON.parse(message.toString()); }
  catch { console.warn("[MQTT] Non-JSON message on", topic); return; }

  const timestamp = Date.now();
  const isoTime   = new Date(timestamp).toISOString();
  console.log(`[MQTT] ${topic} →`, payload);

  try {
    if (topic === "feedration/status") {
      const record = { ...payload, timestamp, isoTime };
      latestReading = record;
      await db.ref("feedration/latest").set(record);
      await db.ref("feedration/logs").push(record);

      // BUG FIX: stage keys now match ESP32 uppercase names (STARTER/GROWER/FINISHER)
      const stageName = payload.stage || "UNKNOWN";
      await db.ref(`feedration/stages/${stageName}/latest`).set(record);
      console.log(`[Firebase] Status written. Stage: ${stageName}`);
    }
    else if (topic === "feedration/feed") {
      await db.ref("feedration/sensors/feed").set({ ...payload, timestamp, isoTime });
    }
    else if (topic === "feedration/water") {
      await db.ref("feedration/sensors/water").set({ ...payload, timestamp, isoTime });
    }
    else if (topic === "feedration/weight") {
      await db.ref("feedration/sensors/chickenWeight").set({ ...payload, timestamp, isoTime });
    }
  } catch (err) {
    console.error("[Firebase] Write error:", err.message);
  }

  // ── Alert sub-log ─────────────────────────────────────
  // BUG FIX: field names now match ESP32 payload (alertFeed / alertWater)
  if (topic === "feedration/status" && (payload.alertFeed || payload.alertWater)) {
    try {
      await db.ref("feedration/alerts").push({
        timestamp,
        isoTime,
        alertFeed:       payload.alertFeed  || false,
        alertWater:      payload.alertWater || false,
        feedWeightGrams: payload.feedWeightGrams,
        feedPercent:     payload.feedPercent,
        waterLevelRaw:   payload.waterLevelRaw,
        stage:           payload.stage,
      });
      console.log("[Firebase] Alert logged.");
    } catch (err) {
      console.error("[Firebase] Alert write error:", err.message);
    }
  }
});

// ─── Graceful Shutdown ───────────────────────────────────────
process.on("SIGINT", () => {
  console.log("\n[SHUTDOWN] Closing connections...");
  mqttClient.end();
  process.exit(0);
});
