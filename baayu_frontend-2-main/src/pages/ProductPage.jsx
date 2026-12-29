
import { SectionLabel, SectionTitle, SectionSubtitle } from '../components/ui/UI'
import styles from './ProductPage.module.css'

const DEVICE_PRODUCTS = [
  {
    name: 'BAAYU Air Quality Monitoring Device',
    type: 'Prototype Device',
    image: '/device1.jpg',
    alt: 'BAAYU air quality monitoring device prototype',
    summary:
      'The BAAYU physical prototype developed to validate the sensing stack, device enclosure, and real-time environmental telemetry.',
    specs: [
      ['Sensors', 'Fine particle, DHT22, CO2'],
      ['Controller', 'ESP32'],
      ['Stage', 'Field validation and enclosure testing'],
      ['Use case', 'Air quality sensing and calibration trials'],
    ],
  },
  {
    name: 'BAAYU Smart Monitoring Device',
    type: 'Monitoring Device',
    image: '/device2.jpg',
    alt: 'BAAYU smart environmental monitoring device',
    summary:
      'The refined BAAYU monitoring device designed to combine environmental sensors, location tracking, and reliable telemetry for continuous air quality monitoring.',
    specs: [
      ['Sensors', 'Fine particle, DHT22, CO2, BMP180, GPS'],
      ['Controller', 'ESP32'],
      ['Stage', 'Deployment and field testing'],
      ['Use case', 'Continuous live AQI monitoring'],
    ],
  },
]

const DEVICE_SPEC_ROWS = [
  { label: 'Fine particle sensor', value: 'Primary AQI particulate feed' },
  { label: 'DHT22', value: 'Temperature and humidity monitoring' },
  { label: 'CO2', value: 'Air quality gas trend indicator' },
  { label: 'BMP180', value: 'Atmospheric pressure monitoring' },
  { label: 'GPS', value: 'Device latitude and longitude' },
  { label: 'ESP32', value: 'Telemetry controller and network transport' },
]

const DASHBOARD_AUDIENCES = [
  {
    title: 'For Governments',
    copy:
      'AQI dashboards help governments identify pollution hotspots, guide policy, prioritize interventions, and create transparent public reporting for city air quality.',
    points: ['Ward-level pollution visibility', 'Evidence for policy action', 'Public health alerting'],
  },
  {
    title: 'For Business',
    copy:
      'Businesses need AQI visibility to protect workers, manage indoor-outdoor operations, assess site quality, and build trust through measurable environmental data.',
    points: ['Workplace safety insight', 'Location quality signals', 'ESG and reporting support'],
  },
  {
    title: 'For Individuals',
    copy:
      'Individuals need AQI data to decide when to go outside, use masks or purifiers, protect children and elders, and understand the real conditions around them.',
    points: ['Daily health decisions', 'Family protection', 'Hyperlocal air awareness'],
  },
]

const UPCOMING_ITEMS = [
  {
    title: 'Global Sensor Network Expansion',
    detail:
      'Expanding the BAAYU monitoring network with additional AQI devices across urban centers, highways, institutions, and underserved regions to improve real-time environmental coverage.',
  },
  {
    title: 'AI-Powered AQI Forecasting Engine',
    detail:
      'Developing machine learning models using atmospheric, environmental, and historical sensor datasets to deliver localized air quality predictions and environmental intelligence.',
  },
  {
    title: 'Developer API & Data Access Platform',
    detail:
      'Building API infrastructure that enables developers, researchers, businesses, and smart-city platforms to access real-time AQI streams, historical datasets, predictive analytics, and environmental insights.',
  },
]

function DevicePhoto({ src, alt, label }) {
  return (
    <div className={styles.deviceVisual}>
      <img className={styles.deviceImage} src={src} alt={alt} />
      <div className={styles.deviceLabel}>{label}</div>
    </div>
  )
}

export default function ProductPage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <SectionLabel>Product</SectionLabel>
          <h1 className={styles.heroTitle}>
            Devices, dashboards, and the future of environmental intelligence.
          </h1>
          <p className={styles.heroDesc}>
            BAAYU combines smart environmental monitoring devices, actionable
            dashboard intelligence, and an expanding ecosystem into one
            environmental monitoring platform.
          </p>
        </div>

        <nav className={styles.sectionNav} aria-label="Product sections">
          <a href="#devices" className={styles.sectionLink}>Devices</a>
          <a href="#dashboard" className={styles.sectionLink}>Dashboard</a>
          <a href="#upcoming" className={styles.sectionLink}>Upcoming</a>
        </nav>
      </section>

      <section id="devices" className={styles.section}>
        <SectionLabel>Devices</SectionLabel>
        <SectionTitle>Smart devices for real-world air quality monitoring.</SectionTitle>
        <SectionSubtitle>
          BAAYU devices are designed around practical air quality sensing,
          reliable telemetry, and scalable environmental monitoring.
        </SectionSubtitle>

        <div className={styles.deviceGrid}>
          {DEVICE_PRODUCTS.map((device) => (
            <article key={device.name} className={styles.deviceCard}>
              <DevicePhoto
                src={device.image}
                alt={device.alt}
                label={device.type}
              />
              <div className={styles.deviceInfo}>
                <div className={styles.deviceType}>{device.type}</div>
                <h3 className={styles.deviceName}>{device.name}</h3>
                <p className={styles.deviceSummary}>{device.summary}</p>

                <div className={styles.specList}>
                  {device.specs.map(([label, value]) => (
                    <div className={styles.specItem} key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className={styles.techPanel}>
          <div className={styles.techIntro}>
            <div className={styles.miniLabel}>Technical Specifications</div>
            <h3 className={styles.panelTitle}>Core hardware stack</h3>
            <p className={styles.techCopy}>
              The BAAYU hardware stack combines particulate sensing,
              environmental telemetry, and location awareness in one
              monitoring unit.
            </p>
          </div>

          <div className={styles.techGrid}>
            {DEVICE_SPEC_ROWS.map((row, index) => (
              <div className={styles.techRow} key={row.label}>
                <div className={styles.techIndex}>
                  {String(index + 1).padStart(2, '0')}
                </div>
                <div className={styles.techBody}>
                  <span>{row.label}</span>
                  <strong>{row.value}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="dashboard"
        className={`${styles.section} ${styles.altSection}`}
      >
        <SectionLabel>Dashboard</SectionLabel>
        <SectionTitle>
          Environmental intelligence for every decision layer.
        </SectionTitle>
        <SectionSubtitle>
          AQI is more than a reading. It is a decision signal for governments,
          businesses, and individuals who need to act on air quality in real time.
        </SectionSubtitle>

        <div className={styles.audienceGrid}>
          {DASHBOARD_AUDIENCES.map((audience) => (
            <article className={styles.audienceCard} key={audience.title}>
              <div className={styles.audienceTitle}>{audience.title}</div>
              <p className={styles.audienceCopy}>{audience.copy}</p>
              <div className={styles.audiencePoints}>
                {audience.points.map((point) => (
                  <span key={point} className={styles.pointTag}>
                    {point}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="upcoming" className={styles.section}>
        <SectionLabel>Upcoming</SectionLabel>
        <SectionTitle>What's coming next for BAAYU.</SectionTitle>
        <SectionSubtitle>
          Expanding environmental monitoring infrastructure, improving
          predictive intelligence, and opening data access to developers
          and organizations.
        </SectionSubtitle>

        <div className={styles.upcomingList}>
          {UPCOMING_ITEMS.map((item, index) => (
            <article className={styles.upcomingCard} key={item.title}>
              <div className={styles.upcomingIndex}>
                {String(index + 1).padStart(2, '0')}
              </div>
              <div>
                <h3 className={styles.upcomingTitle}>{item.title}</h3>
                <p className={styles.upcomingDetail}>{item.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
