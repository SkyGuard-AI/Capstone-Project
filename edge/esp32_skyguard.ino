/*
 * SkyGuard AI (SIH26073) - ESP32 Edge Telemetry & Adaptive Sampling Sketch
 * Hardware: ESP32 + BME280 (Temperature, Pressure, Humidity)
 *
 * Mirrors the server-side AI-1 lightweight edge rules:
 *  - Physical rate-of-change spike check
 *  - Rolling Z-score detector
 *  - Adaptive sampling: sleeps 60s when stable (saves battery), bursts 5s on anomaly
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <Adafruit_BME280.h>

const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* INGEST_URL = "http://YOUR_SERVER_IP:4000/api/ingest";
const char* INGEST_KEY = "skyguard-edge-dev-key";
const char* STATION_ID = "aws-ludhiana";

Adafruit_BME280 bme;

// Rolling stats window (EWMA) for lightweight edge Z-score
float meanTemp = 22.0;
float varTemp = 4.0;
float prevTemp = 22.0;
bool initialized = false;

void setup() {
  Serial.begin(115200);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n[SkyGuard Edge] WiFi connected.");

  if (!bme.begin(0x76)) {
    Serial.println("[SkyGuard Edge] BME280 sensor not found!");
  }
}

bool isEdgeSuspect(float temp, float hum, float pres) {
  if (!initialized) {
    meanTemp = temp;
    prevTemp = temp;
    initialized = true;
    return false;
  }

  // 1. Physical rate-of-change spike (> 6 C in one sample interval)
  if (fabs(temp - prevTemp) > 6.0) return true;

  // 2. Physics plausibility: dew point approximation cannot exceed temp
  float dewPoint = temp - ((100.0 - hum) / 5.0);
  if (dewPoint > temp + 0.5 || temp > 58.0 || temp < -45.0) return true;

  // 3. Lightweight EWMA z-score
  float stdDev = sqrt(max(varTemp, 0.25f));
  float z = fabs(temp - meanTemp) / stdDev;

  // Update rolling baseline only if non-anomalous (edge auto-quarantine)
  if (z < 3.5) {
    float alpha = 0.05;
    float diff = temp - meanTemp;
    meanTemp += alpha * diff;
    varTemp = (1.0 - alpha) * varTemp + alpha * (diff * diff);
  }

  prevTemp = temp;
  return z >= 3.5;
}

void loop() {
  float temp = bme.readTemperature();
  float hum = bme.readHumidity();
  float pres = bme.readPressure() / 100.0F;

  bool suspect = isEdgeSuspect(temp, hum, pres);

  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(INGEST_URL);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("x-ingest-key", INGEST_KEY);

    String payload = String("{\"station_id\":\"") + STATION_ID +
      "\",\"temperature_c\":" + String(temp, 2) +
      ",\"pressure_hpa\":" + String(pres, 2) +
      ",\"humidity_pct\":" + String(hum, 2) +
      ",\"source\":\"esp32\"}";

    int code = http.POST(payload);
    Serial.printf("[SkyGuard Edge] POST %s -> %d (suspect=%d)\n", payload.c_str(), code, suspect);
    http.end();
  }

  // Energy efficiency: Adaptive sampling interval
  // Normal state -> 60s low-power delay; Suspect anomaly -> 5s burst verification
  delay(suspect ? 5000 : 60000);
}
