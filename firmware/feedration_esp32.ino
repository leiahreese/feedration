// ============================================================
//  FeedRation Monitor — ESP32 Firmware  (feedration_esp32.ino)
//  1× Chicken Weight Sensor (HX711) + 1× Feed Weight Sensor (HX711)
//  + Servo (feed gate) + Relay (water pump) + Ultrasonic (water level)
//  + WiFi + MQTT → publishes to HiveMQ broker
//
//  Required Libraries (install via Arduino Library Manager):
//    - HX711 by Bogdan Necula
//    - ESP32Servo by Kevin Harrington
//    - PubSubClient by Nick O'Leary
//    - ArduinoJson by Benoit Blanchon
//
//  Calibration:
//    Run the separate calibration sketch first to store
//    "CFVal" (chicken scale) and "CF_Feed" in Preferences.
// ============================================================

#include "HX711.h"
#include <Preferences.h>
#include <ESP32Servo.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

// ── Pin Definitions ───────────────────────────────────────
#define LOADCELL_DOUT_PIN 32
#define LOADCELL_SCK_PIN  33
#define FEED_DOUT_PIN     26
#define FEED_SCK_PIN      27
#define SERVO_PIN         18
#define RELAY_PIN         19
#define TRIG_PIN          17
#define ECHO_PIN          16

// ── WiFi Credentials ──────────────────────────────────────
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// ── MQTT (HiveMQ) Credentials ─────────────────────────────
const char* MQTT_HOST     = "YOUR_HIVEMQ_HOST";   // e.g. abc123.s1.eu.hivemq.cloud
const int   MQTT_PORT     = 8883;                  // TLS port
const char* MQTT_USER     = "YOUR_MQTT_USER";
const char* MQTT_PASS     = "YOUR_MQTT_PASS";
const char* MQTT_CLIENT_ID = "feedration-esp32";

// ── MQTT Topics ───────────────────────────────────────────
#define TOPIC_STATUS  "feedration/status"
#define TOPIC_FEED    "feedration/feed"
#define TOPIC_WATER   "feedration/water"
#define TOPIC_WEIGHT  "feedration/weight"

// ── Water Level Thresholds ────────────────────────────────
// NOTE: Ultrasonic measures distance from sensor DOWN to water surface.
//       Larger distance = lower water level.
#define WATER_LOW_CM   7   // cm — water is LOW if distance > this
#define WATER_OK_CM    4   // cm — water is OK  if distance <= this

// ── Servo Positions ───────────────────────────────────────
#define SERVO_CLOSED   0
#define SERVO_OPEN     90

// ── Feed Dispense Safety Timeout ─────────────────────────
#define DISPENSE_TIMEOUT_MS  30000  // 30 seconds max per dispense

// ── Offset to prevent over-dispensing ────────────────────
const float OFFSET_GRAMS = 4.0;

// ── Broiler Reference Matrix ──────────────────────────────
struct BroilerStage {
  const char* name;
  float minWeight;   // grams
  float maxWeight;   // grams
  int feedPerDay;    // grams
  int waterPerDay;   // mL
};

const BroilerStage broilerStages[] = {
  { "STARTER",  50,   600,  30,  60  },
  { "GROWER",   600,  1200, 70,  115 },
  { "FINISHER", 1200, 2500, 130, 205 }
};
const int NUM_STAGES = 3;

// ── Global Objects ────────────────────────────────────────
HX711      chickScaleSensor;
HX711      feedSensor;
Servo      feedServo;
Preferences preferences;

WiFiClient   wifiClient;
PubSubClient mqttClient(wifiClient);

// ── State ─────────────────────────────────────────────────
String currentStage   = "UNKNOWN";
float  previousWeight = 0;

// ── Feed container capacity ───────────────────────────────
const float FEED_CONTAINER_GRAMS = 30000.0;  // 30 kg

// =============================================================
//  WiFi + MQTT Helpers
// =============================================================

void connectWiFi() {
  Serial.print("[WiFi] Connecting to ");
  Serial.print(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    attempts++;
    if (attempts > 40) {   // 20-second timeout, then reboot
      Serial.println("\n[WiFi] FAILED. Rebooting...");
      ESP.restart();
    }
  }
  Serial.println();
  Serial.print("[WiFi] Connected! IP: ");
  Serial.println(WiFi.localIP());
}

void connectMQTT() {
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  int retries = 0;
  while (!mqttClient.connected()) {
    Serial.print("[MQTT] Connecting...");
    if (mqttClient.connect(MQTT_CLIENT_ID, MQTT_USER, MQTT_PASS)) {
      Serial.println(" connected.");
    } else {
      Serial.print(" failed, rc=");
      Serial.print(mqttClient.state());
      retries++;
      if (retries > 5) {
        Serial.println("\n[MQTT] Too many retries. Rebooting...");
        ESP.restart();
      }
      Serial.println(" Retrying in 5s...");
      delay(5000);
    }
  }
}

void ensureConnected() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (!mqttClient.connected())        connectMQTT();
  mqttClient.loop();   // keep MQTT heartbeat alive
}

// =============================================================
//  MQTT Publish Helpers
// =============================================================

// Publishes a float value to a single-value topic (feed/water/weight)
void publishSensor(const char* topic, const char* key, float value) {
  StaticJsonDocument<128> doc;
  doc[key] = round(value * 10) / 10.0;  // 1 decimal place
  char buf[128];
  serializeJson(doc, buf);
  mqttClient.publish(topic, buf);
}

// Publishes the full status payload to feedration/status
void publishStatus(float chickWeight, float feedWeight,
                   long  waterDistCm, String stage,
                   int   targetFeed,  int targetWater,
                   bool  alertFeed,   bool alertWater) {

  StaticJsonDocument<512> doc;
  doc["chickWeightGrams"]  = round(chickWeight);
  doc["feedWeightGrams"]   = round(feedWeight);
  doc["waterLevelRaw"]     = waterDistCm;
  doc["stage"]             = stage;
  doc["targetFeedGrams"]   = targetFeed;
  doc["targetWaterML"]     = targetWater;
  doc["alertFeed"]         = alertFeed;
  doc["alertWater"]        = alertWater;
  // Feed % based on container capacity
  float feedPct = constrain((feedWeight / FEED_CONTAINER_GRAMS) * 100.0, 0, 100);
  doc["feedPercent"]       = round(feedPct * 10) / 10.0;

  char buf[512];
  serializeJson(doc, buf);
  Serial.print("[MQTT] → ");
  Serial.print(TOPIC_STATUS);
  Serial.print(" : ");
  Serial.println(buf);
  mqttClient.publish(TOPIC_STATUS, buf);
}

// =============================================================
//  Stage Detection
// =============================================================

String detectStage(float weight) {
  for (int i = 0; i < NUM_STAGES; i++) {
    if (weight >= broilerStages[i].minWeight &&
        weight <= broilerStages[i].maxWeight) {
      return String(broilerStages[i].name);
    }
  }
  return "OUT_OF_RANGE";
}

int getTargetFeed(String stage) {
  for (int i = 0; i < NUM_STAGES; i++) {
    if (String(broilerStages[i].name) == stage)
      return broilerStages[i].feedPerDay;
  }
  return 0;
}

int getTargetWater(String stage) {
  for (int i = 0; i < NUM_STAGES; i++) {
    if (String(broilerStages[i].name) == stage)
      return broilerStages[i].waterPerDay;
  }
  return 0;
}

// =============================================================
//  Ultrasonic Water Level
// =============================================================

// Returns distance in cm from sensor to water surface.
// Returns 999 on timeout (sensor error / out of range).
long getWaterDistance() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  // 30 ms timeout → max ~5 m range; 0 = timeout
  unsigned long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  if (duration == 0) return 999;  // sensor timeout / out of range

  long distance = (long)(duration * 0.034 / 2);
  return distance;
}

// Returns true  → water is available (distance <= WATER_LOW_CM)
// Returns false → water is LOW      (distance >  WATER_LOW_CM)
bool isWaterAvailable() {
  long dist = getWaterDistance();
  Serial.print("[Water] Distance: ");
  Serial.print(dist);
  Serial.println(" cm");
  if (dist > WATER_LOW_CM) {
    Serial.println("[Water] WARNING: Water level LOW!");
    return false;
  }
  return true;
}

// =============================================================
//  Feed Dispensing
// =============================================================

// BUG FIX: Added 30-second safety timeout so the servo cannot
// stay open indefinitely if the feed sensor malfunctions.
float dispenseFeed(int targetGrams) {
  Serial.println();
  Serial.print("[Feed] Dispensing ");
  Serial.print(targetGrams);
  Serial.println(" g...");

  float initialWeight = feedSensor.get_units(10);
  Serial.print("[Feed] Initial weight: ");
  Serial.println(initialWeight, 1);

  feedServo.write(SERVO_OPEN);
  Serial.println("[Feed] Servo OPEN");
  delay(500);

  unsigned long startTime = millis();
  float weightDropped     = 0;

  while (true) {
    // ── Safety timeout ───────────────────────────────────
    if (millis() - startTime > DISPENSE_TIMEOUT_MS) {
      feedServo.write(SERVO_CLOSED);
      Serial.println("[Feed] TIMEOUT — Servo force-closed!");
      break;
    }

    float currentWeight = feedSensor.get_units(10);
    weightDropped = initialWeight - currentWeight;

    if (weightDropped >= (targetGrams - OFFSET_GRAMS)) {
      feedServo.write(SERVO_CLOSED);
      Serial.println("[Feed] Servo CLOSED");
      break;
    }

    Serial.print("[Feed] Dropped: ");
    Serial.print(weightDropped, 1);
    Serial.print(" g / Target: ");
    Serial.println(targetGrams);

    delay(100);
  }

  delay(500);

  float finalWeight    = feedSensor.get_units(10);
  float actualDispensed = initialWeight - finalWeight;

  Serial.print("[Feed] Actual dispensed: ");
  Serial.print(actualDispensed, 1);
  Serial.println(" g");
  Serial.println("------------------------------");

  // Publish updated feed sensor reading
  ensureConnected();
  publishSensor(TOPIC_FEED, "feedWeightGrams", finalWeight);

  return actualDispensed;
}

// =============================================================
//  Water Dispensing
// =============================================================

float dispenseWater(int targetMilliliters) {
  Serial.println();
  Serial.print("[Water] Dispensing ");
  Serial.print(targetMilliliters);
  Serial.println(" mL...");

  long initialDist = getWaterDistance();

  // Guard: abort if water level is already low
  if (initialDist > WATER_LOW_CM) {
    Serial.println("[Water] ERROR: Insufficient water. Skipping dispense.");
    return 0;
  }

  Serial.print("[Water] Level BEFORE: ");
  Serial.print(initialDist);
  Serial.println(" cm");

  // ~62 ms per mL — calibrate this constant for your pump
  int durationMs = targetMilliliters * 62;
  digitalWrite(RELAY_PIN, LOW);    // Pump ON
  delay(durationMs);
  digitalWrite(RELAY_PIN, HIGH);   // Pump OFF
  Serial.println("[Water] Pump OFF");

  delay(1000);  // wait for water to settle

  long finalDist = getWaterDistance();
  Serial.print("[Water] Level AFTER: ");
  Serial.print(finalDist);
  Serial.println(" cm");
  Serial.println("------------------------------");

  // Publish updated water reading
  ensureConnected();
  publishSensor(TOPIC_WATER, "waterLevelRaw", (float)finalDist);

  return (float)targetMilliliters;  // return nominal amount dispensed
}

// =============================================================
//  Setup
// =============================================================

void setup() {
  Serial.begin(115200);
  delay(500);

  Serial.println("==============================");
  Serial.println("  FeedRation Monitor v1.0");
  Serial.println("  ESP32 Firmware");
  Serial.println("==============================");

  // ── Preferences / Calibration ────────────────────────
  preferences.begin("CF", false);

  // ── Chicken weight sensor ─────────────────────────────
  chickScaleSensor.begin(LOADCELL_DOUT_PIN, LOADCELL_SCK_PIN);
  float CF_Chick = preferences.getFloat("CFVal", 0);
  if (CF_Chick == 0) {
    Serial.println("ERROR: No chicken-scale calibration factor found!");
    Serial.println("Run calibration sketch first, then reflash.");
    while (1) { delay(1000); }   // blink/halt — don't proceed
  }
  chickScaleSensor.set_scale(CF_Chick);
  chickScaleSensor.tare();
  Serial.println("[Setup] Chicken weight sensor ready.");
  delay(500);

  // ── Feed weight sensor ────────────────────────────────
  feedSensor.begin(FEED_DOUT_PIN, FEED_SCK_PIN);
  delay(1000);
  float CF_Feed = preferences.getFloat("CF_Feed", 0);
  if (CF_Feed == 0) {
    Serial.println("ERROR: No feed-scale calibration factor found!");
    while (1) { delay(1000); }
  }
  feedSensor.set_scale(CF_Feed);
  if (feedSensor.is_ready()) {
    feedSensor.tare();
    delay(500);
    Serial.println("[Setup] Feed sensor ready & tared.");
  } else {
    Serial.println("[Setup] WARNING: Feed sensor not ready. Skipping tare.");
  }

  // ── Servo ─────────────────────────────────────────────
  ESP32PWM::allocateTimer(0);
  feedServo.setPeriodHertz(50);
  feedServo.attach(SERVO_PIN, 500, 2400);
  feedServo.write(SERVO_CLOSED);
  Serial.println("[Setup] Servo ready.");
  delay(500);

  // ── Pump relay ────────────────────────────────────────
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);  // HIGH = pump OFF (active-LOW relay)
  Serial.println("[Setup] Pump relay ready.");
  delay(500);

  // ── Ultrasonic sensor ─────────────────────────────────
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  Serial.println("[Setup] Ultrasonic sensor ready.");

  // ── WiFi ──────────────────────────────────────────────
  connectWiFi();

  // ── MQTT ──────────────────────────────────────────────
  connectMQTT();

  Serial.println("==============================");
  Serial.println("Place chicken on scale platform.");
  Serial.println("------------------------------");
}

// =============================================================
//  Main Loop
// =============================================================

void loop() {
  ensureConnected();  // keep WiFi + MQTT alive

  if (!chickScaleSensor.is_ready()) {
    Serial.println("[Loop] Chicken scale HX711 not ready.");
    delay(500);
    return;
  }

  float weight = chickScaleSensor.get_units(10);
  if (weight < 0) weight = 0;

  String stage = detectStage(weight);
  long   waterDist = getWaterDistance();
  float  feedWeight = feedSensor.is_ready() ? feedSensor.get_units(5) : 0;
  if (feedWeight < 0) feedWeight = 0;

  bool alertFeed  = (feedWeight  < 500);          // <500 g feed remaining
  bool alertWater = (waterDist   > WATER_LOW_CM); // water too low

  // Publish individual sensor readings
  publishSensor(TOPIC_WEIGHT, "chickWeightGrams", weight);
  publishSensor(TOPIC_FEED,   "feedWeightGrams",  feedWeight);
  publishSensor(TOPIC_WATER,  "waterLevelRaw",    (float)waterDist);

  // Publish full status payload
  publishStatus(
    weight,
    feedWeight,
    waterDist,
    stage,
    getTargetFeed(stage),
    getTargetWater(stage),
    alertFeed,
    alertWater
  );

  // ── Dispense only on significant weight change ─────────
  // Trigger if: valid stage, weight > 50 g, changed by >50 g since last read
  if (stage != "OUT_OF_RANGE" &&
      weight > 50 &&
      abs(weight - previousWeight) > 50) {

    Serial.println("[Loop] Weight change detected. Stabilizing 3s...");
    delay(3000);

    // Re-read stabilized weight
    weight = chickScaleSensor.get_units(10);
    if (weight < 0) weight = 0;
    stage = detectStage(weight);
    previousWeight = weight;
    currentStage   = stage;

    Serial.print("[Loop] Stable Weight: ");
    Serial.print(weight, 1);
    Serial.print(" g  |  Stage: ");
    Serial.println(stage);

    for (int i = 0; i < NUM_STAGES; i++) {
      if (String(broilerStages[i].name) == stage) {
        int targetFeed  = broilerStages[i].feedPerDay;
        int targetWater = broilerStages[i].waterPerDay;

        Serial.print("[Loop] Target Feed:  "); Serial.print(targetFeed);  Serial.println(" g");
        Serial.print("[Loop] Target Water: "); Serial.print(targetWater); Serial.println(" mL");

        float dispensedFeed  = dispenseFeed(targetFeed);
        float dispensedWater = dispenseWater(targetWater);

        // Refresh readings after dispensing and publish final status
        feedWeight  = feedSensor.is_ready() ? feedSensor.get_units(5) : 0;
        if (feedWeight < 0) feedWeight = 0;
        waterDist   = getWaterDistance();
        alertFeed   = (feedWeight < 500);
        alertWater  = (waterDist  > WATER_LOW_CM);

        publishStatus(weight, feedWeight, waterDist, stage,
                      targetFeed, targetWater, alertFeed, alertWater);
        break;
      }
    }
  }

  delay(500);
}
