import L from "leaflet";

import "leaflet/dist/leaflet.css";

import { useEffect, useState } from "react";

import { MapContainer, Marker, Popup, TileLayer, ZoomControl, useMap } from "react-leaflet";

import { Wind, Thermometer, Droplets, Wifi, Clock, Activity } from "lucide-react";

import { fetchMapNodes } from "../../services/map.service";

import { socket } from "../../sockets/socket.client";

import styles from "./LiveMap.module.css";



const DEFAULT_CENTER = [27.7007, 85.3001];

const localityCache = {};



function getMarkerColor(aqi) {

if (aqi <= 50) return "#4ADE80";

if (aqi <= 100) return "#FCD34D";

if (aqi <= 150) return "#FB923C";

if (aqi <= 200) return "#F87171";

if (aqi <= 300) return "#E879F9";

return "#EF4444";

}



async function getLocality(lat, lng, nodeId) {

if (localityCache[nodeId]) return localityCache[nodeId];

try {

const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {

headers: { "User-Agent": "aqi-map-app" },

});

const data = await res.json();

const locality = data.address?.suburb || data.address?.neighbourhood || data.address?.village || data.address?.town || data.address?.city || "Unknown Area";

localityCache[nodeId] = locality;

return locality;

} catch (err) {

return "Unknown Area";

}

}



function mapNodeToDevice(node, locality = "Unknown Area") {

const lat = node.lat ?? node.location?.lat;

const lng = node.lng ?? node.location?.lng;

return {

cityKey: node.nodeId,

cityLabel: locality,

coords: [lat, lng],

nodeId: node.nodeId,

aqi: node.aqi,

status: node.aqiLevel,

color: getMarkerColor(node.aqi),

connectivity: getConnectivityStatus(node.lastUpdate),

lastSeen: getTimeAgo(node.lastUpdate),

telemetry: {

pm25: node.pm25,

temperature: node.temperature,

humidity: node.humidity || 0,

mq135: node.pm10,

},

};

}



function getTimeAgo(t) {

const past = new Date(t);

if (isNaN(past.getTime())) return "just now";

const diff = Math.floor((new Date() - past) / 1000);

if (diff < 60) return `${diff}s`;

if (diff < 3600) return `${Math.floor(diff / 60)}m`;

return `${Math.floor(diff / 3600)}h`;

}



function getConnectivityStatus(t) {

return (new Date() - new Date(t)) / 60000 <= 5 ? "online" : "offline";

}



function createMarkerIcon(color, isActive) {

const size = isActive ? 22 : 16;

return L.divIcon({

className: "",

html: `<div class="mapMarkerDot ${isActive ? "mapMarkerDotSelected" : ""}"

style="--marker-size:${size}px; --marker-color:${color}; --marker-halo:${isActive ? 10 : 4}px;"></div>`,

iconSize: [size, size],

iconAnchor: [size / 2, size / 2],

});

}



function FitMapToDevices({ selectedCoords }) {

const map = useMap();

useEffect(() => {

if (selectedCoords) map.flyTo(selectedCoords, 13, { animate: true, duration: 0.8 });

}, [map, selectedCoords]);

return null;

}



export default function LiveMap({ mode = "panel", onNodeSelect }) {

const [devices, setDevices] = useState([]);

const [selectedCityKey, setSelectedCityKey] = useState(null);



const handleSelection = (device) => {

setSelectedCityKey(device.cityKey);

// 🚀 Update the parent Dashboard

if (onNodeSelect) onNodeSelect(device);

window.dispatchEvent(new CustomEvent('LIVE_NODE_SELECT', { detail: device }));

};



useEffect(() => {

const load = async () => {

const res = await fetchMapNodes();

const mapped = await Promise.all(res.map(async (n) => {

const locality = await getLocality(n.lat ?? n.location?.lat, n.lng ?? n.location?.lng, n.nodeId);

return mapNodeToDevice(n, locality);

}));

setDevices(mapped);

if (mapped.length && !selectedCityKey) handleSelection(mapped[0]);

};

load();

}, []);



useEffect(() => {

socket.on("node:update", async (node) => {

const locality = localityCache[node.nodeId] || "Loading...";

const updated = mapNodeToDevice(node, locality);

setDevices(prev => {

const idx = prev.findIndex(d => d.cityKey === updated.cityKey);

if (idx === -1) return [...prev, updated];

const copy = [...prev]; copy[idx] = updated; return copy;

});

});

return () => socket.off("node:update");

}, []);



const selectedDevice = devices.find(d => d.cityKey === selectedCityKey);

const isPageMode = mode === "page";



return (

<section className={`${styles.panel} ${isPageMode ? styles.panelPage : ""}`}>

{!isPageMode && (

<div className={styles.header}>

<div>

<div className={styles.kicker}>IoT Network Infrastructure</div>

<h3 className={styles.title}>Real-time Node Operations</h3>

</div>

<div className={styles.legend}>

<span className={styles.legendItem}><i style={{ background: "#4ADE80" }} /> Good</span>

<span className={styles.legendItem}><i style={{ background: "#EF4444" }} /> Critical</span>

</div>

</div>

)}



<div className={`${styles.layout} ${isPageMode ? styles.layoutPage : ""}`}>

<div className={styles.mapShell}>

<MapContainer center={DEFAULT_CENTER} zoom={11} zoomControl={false} attributionControl={false} className={styles.mapFrame}>

<TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />

<ZoomControl position="bottomright" />

<FitMapToDevices selectedCoords={selectedDevice?.coords} />



{devices.map((device) => (

<Marker

key={device.cityKey}

position={device.coords}

icon={createMarkerIcon(device.color, device.cityKey === selectedCityKey)}

eventHandlers={{ click: () => handleSelection(device) }}

/>

))}

</MapContainer>

</div>



{!isPageMode && (

<aside className={styles.nodeRail}>

<div className={styles.railHeader}>

<div className={styles.railTitle}>Active Nodes</div>

<div className={styles.mapMeta}>{devices.length} Devices</div>

</div>

<div className={styles.nodeList}>

{devices.map((device) => {

const isActive = device.cityKey === selectedCityKey;

const online = device.connectivity === "online";

return (

<button key={device.cityKey} className={`${styles.nodeCard} ${isActive ? styles.nodeCardActive : ""}`} onClick={() => handleSelection(device)}>

<div className={styles.nodeTop}>

<div className={styles.nodeCity}>{device.cityLabel}</div>

<span className={`${styles.statusPill} ${online ? styles.online : styles.offline}`} />

</div>

<div className={styles.nodeId}>

{device.nodeId} · <span style={{color: device.color}}>AQI {device.aqi}</span>

</div>

</button>

);

})}

</div>

</aside>

)}

</div>

</section>

);

}
