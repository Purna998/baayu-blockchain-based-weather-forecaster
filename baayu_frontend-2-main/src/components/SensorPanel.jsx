import { Wind, Thermometer, Droplets, Clock, Hash, Gauge } from "lucide-react";
import styles from "./SensorPanel.module.css";

const CONFIG = [
  { key: "pm25", label: "PM2.5", unit: "µg/m³", icon: <Wind size={14} /> },
  { key: "temperature", label: "Temp", unit: "°C", icon: <Thermometer size={14} /> },
  { key: "humidity", label: "Humid", unit: "%", icon: <Droplets size={14} /> },
  { key: "mq135", label: "CO2", unit: "ppm", icon: <Gauge size={14} /> },
];
export default function SensorPanel({ telemetry, device, variant = "floating" }) {
  if (!telemetry) return null;

  const isOnline = device?.connectivity?.toLowerCase() === "online";

  // Assuming 'device.lastSeen' already contains your "Just now / 1h ago" string
  const lastSeenLabel = device?.lastSeen || "Unknown";

  return (
    <div
      className={`${styles.panel} ${styles[variant]} ${isOnline ? styles.isOnline : styles.isOffline}`}
      style={{ "--node": isOnline ? device?.color : "#65746A" }}
    >

      {/* HEADER */}
      <div className={styles.header}>
        <div className={styles.meta}>
          <div className={styles.title}>
            {device?.cityLabel || "Unknown Node"}
          </div>

          <div className={styles.details}>
            <span className={styles.detailItem}>
              <Hash size={10} /> {device?.nodeId || "000"}
            </span>
            <span className={styles.detailItem}>
              <Clock size={10} />{lastSeenLabel === "just now" ? lastSeenLabel : `${lastSeenLabel} ago`}
            </span>
          </div>
        </div>

        <div className={`${styles.statusBadge} ${isOnline ? styles.online : styles.offline}`}>
          <span className={styles.dot} />
          {isOnline ? "LIVE" : "OFFLINE"}
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className={styles.contentArea}>
        <div className={styles.aqiHero}>
          <div className={styles.aqiMain}>
            <span className={styles.aqiLabel}>AQI</span>
            <span className={styles.aqiValue}>
              {device?.aqi ?? "--"}
            </span>
          </div>
          <div className={styles.aqiMeta}>
            <div className={styles.aqiStatus}>
              {isOnline ? String(device?.status || "Good").replace(/_/g, " ").toLowerCase() : "Station Offline"}
            </div>
            <div className={styles.aqiHint}>Environmental Index</div>
          </div>
        </div>

        {/* SENSOR GRID */}
        <div className={styles.grid}>
          {CONFIG.map((m) => (
            <div className={styles.card} key={m.key}>
              <div className={styles.cardIcon}>{m.icon}</div>
              <div className={styles.cardData}>
                <div className={styles.value}>
                  {telemetry[m.key]?.toFixed(1) ?? "0.0"}
                  <span className={styles.unit}>{m.unit}</span>
                </div>
                <div className={styles.label}>{m.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
