// Global variables you can adjust at any time
globalThis.SEND_INTERVAL_MS = 10000; // 10 seconds in milliseconds
globalThis.API_BASE_URL = "http://localhost:5002/api/v1";
const INGEST_PATH = "/node/ingest";

const CONFIG = {
  nodeId: "NODE_001",
  signature:
    "KJXG3pULqQnKhDPk3RgoRWz2XoWUcEfCrEM6z5uFM64fHcBPqLpywuzMP6UgmxGjGsfzDmJYH2c6UHVuXGYSsFb",
  latitude: 28.209300351219984,
  longitude: 83.90802503721822,
  timeoutMs: 15000,
};

// Helper to change interval cleanly at runtime (e.g., setSendInterval(5000))
let timerId = null;
function setSendInterval(newIntervalMs) {
  if (typeof newIntervalMs !== "number" || newIntervalMs < 500) {
    console.error("[Interval] Invalid interval (must be >= 500 ms):", newIntervalMs);
    return;
  }
  globalThis.SEND_INTERVAL_MS = newIntervalMs;
  if (timerId) {
    clearInterval(timerId);
  }
  timerId = setInterval(sendTelemetry, globalThis.SEND_INTERVAL_MS);
  console.log(`[Interval] Updated to ${globalThis.SEND_INTERVAL_MS} ms (${globalThis.SEND_INTERVAL_MS / 1000}s)`);
}
globalThis.setSendInterval = setSendInterval;

// Initial simulated baseline readings
let state = {
  temperature: 22.5,
  humidity: 60.0,
  pm25: 18.4,
  co2: 650,
};

function epaAQI(C, Cl, Ch, Il, Ih) {
  return Math.round(((Ih - Il) / (Ch - Cl)) * (C - Cl) + Il);
}

function aqiFromPM25(p) {
  if (p <= 0) return 0;
  if (p <= 12.0) return epaAQI(p, 0.0, 12.0, 0, 50);
  if (p <= 35.4) return epaAQI(p, 12.0, 35.4, 50, 100);
  if (p <= 55.4) return epaAQI(p, 35.4, 55.4, 100, 150);
  if (p <= 150.4) return epaAQI(p, 55.4, 150.4, 150, 200);
  if (p <= 250.4) return epaAQI(p, 150.4, 250.4, 200, 300);
  if (p <= 350.4) return epaAQI(p, 250.4, 350.4, 300, 400);
  if (p <= 500.4) return epaAQI(p, 350.4, 500.4, 400, 500);
  return 500;
}

function aqiFromCO2(c) {
  if (c <= 400) return 0;
  if (c <= 600) return epaAQI(c, 400, 600, 0, 50);
  if (c <= 1000) return epaAQI(c, 600, 1000, 50, 100);
  if (c <= 2000) return epaAQI(c, 1000, 2000, 100, 150);
  if (c <= 3000) return epaAQI(c, 2000, 3000, 150, 200);
  if (c <= 5000) return epaAQI(c, 3000, 5000, 200, 300);
  return 300;
}

function getAQIStatus(aqi) {
  if (aqi <= 50) return "GOOD";
  if (aqi <= 100) return "MODERATE";
  if (aqi <= 150) return "UNHEALTHY";
  if (aqi <= 200) return "VERY BAD";
  if (aqi <= 300) return "HAZARDOUS";
  return "HAZARDOUS+";
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function drift(current, step, min, max, decimals = 1) {
  const delta = (Math.random() * 2 - 1) * step;
  const next = clamp(current + delta, min, max);
  const factor = Math.pow(10, decimals);
  return Math.round(next * factor) / factor;
}

function readSimulatedSensors() {
  state.temperature = drift(state.temperature, 0.8, 5.0, 45.0, 1);
  state.humidity = drift(state.humidity, 2.5, 15.0, 95.0, 1);
  state.pm25 = drift(state.pm25, 4.0, 0.0, 300.0, 1);
  state.co2 = Math.round(drift(state.co2, 60, 400, 2500, 0));

  const aqiPM25 = state.pm25 > 0 ? aqiFromPM25(state.pm25) : 0;
  const aqiCO2 = aqiFromCO2(state.co2);
  const aqi = Math.max(aqiPM25, aqiCO2);
  const aqiLevel = getAQIStatus(aqi);

  return {
    temperature: state.temperature,
    humidity: state.humidity,
    pm25: state.pm25,
    pm10: Number(state.co2.toFixed(1)),
    co2: state.co2,
    aqi,
    aqiLevel,
  };
}

function buildPayload(readings, epochTime) {
  return {
    nodeId: CONFIG.nodeId,
    signature: CONFIG.signature,
    timestamp: epochTime,
    payload: {
      temperature: readings.temperature,
      humidity: readings.humidity,
      pm25: readings.pm25,
      pm10: readings.pm10,
      aqi: readings.aqi,
      aqiLevel: readings.aqiLevel,
      location: {
        lat: Number(CONFIG.latitude.toFixed(6)),
        lng: Number(CONFIG.longitude.toFixed(6)),
      },
    },
  };
}

function getIngestURL() {
  const base = String(globalThis.API_BASE_URL || "http://localhost:5002/api/v1").replace(/\/+$/, "");
  return `${base}${INGEST_PATH}`;
}

async function sendTelemetry() {
  const serverURL = getIngestURL();
  const epochTime = Math.floor(Date.now() / 1000);
  const readings = readSimulatedSensors();
  const body = buildPayload(readings, epochTime);

  console.log("\n[JSON]:", JSON.stringify(body));
  console.log("[Timestamp]:", epochTime);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.timeoutMs);

  try {
    const res = await fetch(serverURL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const replyText = await res.text();
    console.log("[HTTP Code]:", res.status);
    console.log("[Server Reply]:", replyText);
  } catch (err) {
    console.error("[HTTP Error]:", err.message);
  } finally {
    clearTimeout(timer);
  }

  console.log("\n[CURRENT DATA]:");
  console.log(
    JSON.stringify(
      {
        nodeId: CONFIG.nodeId,
        timestamp: epochTime,
        temperature: readings.temperature,
        humidity: readings.humidity,
        pm25: readings.pm25,
        co2: readings.co2,
        aqi: readings.aqi,
        aqiLevel: readings.aqiLevel,
        location: {
          lat: Number(CONFIG.latitude.toFixed(6)),
          lng: Number(CONFIG.longitude.toFixed(6)),
        },
      },
      null,
      2
    )
  );
  console.log("─────────────────────────────");
}

async function start() {
  console.log(`Starting ${CONFIG.nodeId} simulator -> ${getIngestURL()}`);
  console.log(`Sending every ${globalThis.SEND_INTERVAL_MS / 1000}s. Press Ctrl+C to stop.`);

  await sendTelemetry();
  timerId = setInterval(sendTelemetry, globalThis.SEND_INTERVAL_MS);
}

process.on("SIGINT", () => {
  if (timerId) clearInterval(timerId);
  console.log(`\nStopping ${CONFIG.nodeId}...`);
  process.exit(0);
});

start();
