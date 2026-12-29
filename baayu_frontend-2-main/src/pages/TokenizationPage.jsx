import { useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";

import { useWallet } from "@solana/wallet-adapter-react";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

import {

  Wind,
  Thermometer,
  Droplets,
  Cpu,
  RefreshCw,
  CircleDot,
  Wallet,
  Gauge,
  CheckCircle2,
  Loader2,
  Coins,
} from "lucide-react";

import { PageHeader } from "../components/ui/UI";
import { BRAND_SHORT, TOKEN_SYMBOL } from "../lib/brand";

import { dashboard as fetchDashboard } from "../api/dashboard.api";

import {
  readTokenSession,
  TOKEN_SESSION_EVENT,
} from "../lib/tokenization";

import {
  getNodeRewardBalance,
  claimReward,
} from "../solana/program/baayu.method";

import { useProgram } from "../hooks/useProgram";

import { socket } from "../sockets/socket.client";

import styles from "./TokenizationPage.module.css";

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

const formatTimeAgo = (date) => {
  if (!date) return "just now";

  const diff =
    Date.now() - new Date(date).getTime();

  const sec = Math.floor(diff / 1000);

  if (sec < 60) return `${sec}s ago`;

  const min = Math.floor(sec / 60);

  if (min < 60) return `${min}m ago`;

  const hr = Math.floor(min / 60);

  if (hr < 24) return `${hr}h ago`;

  const day = Math.floor(hr / 24);

  return `${day}d ago`;
};

const getAQIData = (level) => {
  switch (level) {
    case "GOOD":
      return {
        color: "#55D6A0",
        bg: "rgba(16,185,129,0.12)",
        border: "rgba(16,185,129,0.22)",
        text: "Air quality is healthy",
      };

    case "MODERATE":
      return {
        color: "#F2C94C",
        bg: "rgba(245,158,11,0.12)",
        border: "rgba(245,158,11,0.22)",
        text: "Air quality is moderate",
      };

    default:
      return {
        color: "#F07167",
        bg: "rgba(239,68,68,0.12)",
        border: "rgba(239,68,68,0.22)",
        text: "Air quality is unhealthy",
      };
  }
};

// ─────────────────────────────────────────────
// PAGE
// ─────────────────────────────────────────────

export default function TokenizationPage() {
  const [session, setSession] = useState(null);

  const [sessionReady, setSessionReady] =
    useState(false);

  const [node, setNode] = useState(null);

  const [loading, setLoading] = useState(true);

  const [claiming, setClaiming] =
    useState(false);

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const [toast, setToast] = useState(null);

  const { publicKey, connected, disconnect } =
    useWallet();

  const walletConnected =
    connected && !!publicKey;

  const walletAddress = useMemo(
    () => publicKey?.toBase58(),
    [publicKey]
  );

  const program = useProgram();

  // ─────────────────────────────────────────────
  // SESSION
  // ─────────────────────────────────────────────

  useEffect(() => {
    const s = readTokenSession();

    setSession(s);

    setSessionReady(true);

    const onChange = (e) =>
      setSession(e.detail);

    window.addEventListener(
      TOKEN_SESSION_EVENT,
      onChange
    );

    return () =>
      window.removeEventListener(
        TOKEN_SESSION_EVENT,
        onChange
      );
  }, []);

  // ─────────────────────────────────────────────
  // TOAST
  // ─────────────────────────────────────────────

  const showToast = (type, msg) => {
    setToast({ type, msg });

    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // ─────────────────────────────────────────────
  // LOAD DASHBOARD
  // ─────────────────────────────────────────────

  const loadDashboard = async (walletAddr) => {
    if (!walletAddr || !program) return;

    try {
      setLoading(true);

      const res = await fetchDashboard(
        walletAddr
      );

      const data = Array.isArray(res)
        ? res
        : res?.data ?? [];

      const firstNode = data?.[0];

      if (!firstNode) {
        setNode(null);
        return;
      }

      let onChainReward = 0;

      if (firstNode.nodeAccount) {
        try {
          onChainReward =
            await getNodeRewardBalance(
              program,
              firstNode.nodeAccount
            );
        } catch (err) {
          console.error(err);
        }
      }

      setNode({
        ...firstNode,
        onChainReward,
      });

      setLastUpdated(new Date());
    } catch (err) {
      console.error(err);

      showToast(
        "error",
        "Failed to load dashboard"
      );
    } finally {
      setLoading(false);
    }
  };

  // ─────────────────────────────────────────────
  // INITIAL LOAD
  // ─────────────────────────────────────────────

  useEffect(() => {
    if (!walletConnected || !program) return;

    loadDashboard(walletAddress);
  }, [
    walletConnected,
    walletAddress,
    program,
  ]);



useEffect(() => {
  if (!walletConnected) return;

  // CONNECT
  socket.connect();

  // JOIN DASHBOARD ROOM
  socket.emit("join:dashboard");

  // DEBUG
  socket.on("connect", () => {
    console.log(
      "✅ Socket connected:",
      socket.id
    );
  });

  socket.on("disconnect", () => {
    console.log(
      "❌ Socket disconnected"
    );
  });

  // REALTIME NODE UPDATE
  socket.on(
    "node:update",
    (updatedNode) => {
      setNode((prev) => {
        if (!prev) return prev;

        // ONLY UPDATE CURRENT NODE
        if (
          prev.nodeId !== updatedNode.nodeId
        ) {
          return prev;
        }

        return {
          ...prev,

          aqi: updatedNode.aqi,
          aqiLevel:
            updatedNode.aqiLevel,

          pm25: updatedNode.pm25,
          pm10: updatedNode.pm10,

          temperature:
            updatedNode.temperature,

          humidity:
            updatedNode.humidity,

          syncing:
            updatedNode.syncing,

          lastSeen:
            updatedNode.lastSeen,
        };
      });

      setLastUpdated(new Date());
    }
  );

  return () => {
    socket.off("connect");
    socket.off("disconnect");
    socket.off("node:update");
  };
}, [walletConnected]);

  // ─────────────────────────────────────────────
  // OPTIONAL BACKGROUND SYNC
  // ─────────────────────────────────────────────

  useEffect(() => {
    if (!walletConnected || !program)
      return;

    const interval = setInterval(() => {
      loadDashboard(walletAddress);
    }, 300000);

    return () => clearInterval(interval);
  }, [
    walletConnected,
    walletAddress,
    program,
  ]);

  // ─────────────────────────────────────────────
  // CLAIM
  // ─────────────────────────────────────────────

  const handleClaim = async () => {
    if (
      !program ||
      !publicKey ||
      !node?.nodeAccount
    )
      return;

    try {
      setClaiming(true);

      const sig = await claimReward(
        program,
        node.nodeAccount,
        publicKey
      );

      console.log(sig);

      showToast(
        "success",
        "Reward claimed successfully"
      );

      await loadDashboard(walletAddress);
    } catch (err) {
      console.error(err);

      showToast(
        "error",
        err?.message || "Claim failed"
      );
    } finally {
      setClaiming(false);
    }
  };

  // ─────────────────────────────────────────────
  // GUARDS
  // ─────────────────────────────────────────────

  if (sessionReady && !session) {
    return <Navigate to="/login" replace />;
  }

  // ─────────────────────────────────────────────
  // WALLET
  // ─────────────────────────────────────────────

  if (!walletConnected) {
    return (
      <div className={styles.page}>
        <div className={styles.stateCard}>
          <div className={styles.stateIcon}>
            <Wallet size={22} />
          </div>

          <p className={styles.kicker}>
            Operator access
          </p>

          <h1 className={styles.stateTitle}>
            Connect your wallet
          </h1>

          <p className={styles.stateText}>
            Connect your Phantom wallet to
            access your sensor node,
            rewards, and real-time air
            quality telemetry.
          </p>

          <div
            className={styles.walletBtnWrap}
          >
            <WalletMultiButton />
          </div>

          <ul className={styles.stateSteps}>
            <li><span>1</span>Connect the wallet registered to your node</li>
            <li><span>2</span>Review live telemetry and accrued rewards</li>
            <li><span>3</span>Claim on-chain once rewards are synced</li>
          </ul>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────
  // LOADING
  // ─────────────────────────────────────────────

  if (loading && !node) {
    return (
      <div className={styles.page}>
        <div className={styles.stateCard}>
          <Loader2
            className={`${styles.spin} ${styles.stateSpinner}`}
            size={28}
          />

          <h2 className={styles.stateTitle}>Loading dashboard</h2>

          <p className={styles.stateText}>
            Fetching node telemetry and
            on-chain rewards...
          </p>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────
  // EMPTY
  // ─────────────────────────────────────────────

  if (!loading && !node) {
    return (
      <div className={styles.page}>
        <div className={styles.stateCard}>
          <div className={styles.stateIcon}>
            <Cpu size={22} />
          </div>

          <h2 className={styles.stateTitle}>No node registered</h2>

          <p className={styles.stateText}>
            This wallet does not have any
            active {BRAND_SHORT} sensor node.
          </p>

          <div
            className={styles.emptyActions}
          >
            <button
              className={
                styles.secondaryBtn
              }
              onClick={() =>
                loadDashboard(walletAddress)
              }
            >
              <RefreshCw size={15} />
              Retry
            </button>

            <button
              className={
                styles.secondaryBtn
              }
              onClick={disconnect}
            >
              Disconnect
            </button>
          </div>
        </div>
      </div>
    );
  }

  const aqi = getAQIData(node.aqiLevel);

  const claimable =
    (node.onChainReward || 0) > 0;

  return (
    <div className={styles.page}>
      {toast && (
        <div
          className={`${styles.toast} ${
            toast.type === "success"
              ? styles.toastSuccess
              : styles.toastError
          }`}
          role="status"
        >
          {toast.type === "success" ? <CheckCircle2 size={16} /> : <CircleDot size={16} />}
          {toast.msg}
        </div>
      )}

      <PageHeader
        kicker="Operator"
        title="Node & Rewards"
        description="Live telemetry from your registered sensor node and the rewards it has earned on Solana."
        actions={
          <>
            <button
              className={styles.refreshBtn}
              onClick={() =>
                loadDashboard(walletAddress)
              }
            >
              <RefreshCw size={15} className={loading ? styles.spin : undefined} />
              Refresh
            </button>

            <button
              className={
                styles.disconnectBtn
              }
              onClick={disconnect}
            >
              Disconnect
            </button>
          </>
        }
      />

      <div className={styles.heroGrid}>
        <section className={styles.heroCard} style={{ "--aqi": aqi.color }}>
          <div className={styles.cardHead}>
            <div>
              <span className={styles.cardTitle}>Sensor node</span>
              <span className={styles.cardSub}>{node.nodeId || "--"}</span>
            </div>
            <div className={styles.liveBadge}>
              <CircleDot size={10} />
              Live · updated {formatTimeAgo(node.lastSeen)}
            </div>
          </div>

          <div className={styles.heroTop}>
            <div>
              <span className={styles.heroLabel}>
                Current AQI
              </span>

              <div className={styles.aqiValue}>
                {node.aqi ?? "--"}
              </div>

              <p className={styles.aqiText}>
                {aqi.text}
              </p>
            </div>

            <div className={styles.aqiBadge}>
              <Gauge size={16} />
              {node.aqiLevel || "UNKNOWN"}
            </div>
          </div>

          <div className={styles.sensorGrid}>
            <div className={styles.sensorCard}>
              <div className={styles.sensorIconBlue}>
                <Wind size={16} />
              </div>
              <div>
                <span>PM2.5</span>
                <strong>{node.pm25 ?? "--"}</strong>
              </div>
            </div>

            <div className={styles.sensorCard}>
              <div className={styles.sensorIconPurple}>
                <Gauge size={16} />
              </div>
              <div>
                <span>PM10</span>
                <strong>{node.pm10 ?? "--"}</strong>
              </div>
            </div>

            <div className={styles.sensorCard}>
              <div className={styles.sensorIconOrange}>
                <Thermometer size={16} />
              </div>
              <div>
                <span>Temperature</span>
                <strong>{node.temperature ?? "--"}°C</strong>
              </div>
            </div>

            <div className={styles.sensorCard}>
              <div className={styles.sensorIconCyan}>
                <Droplets size={16} />
              </div>
              <div>
                <span>Humidity</span>
                <strong>{node.humidity ?? "--"}%</strong>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.rewardCard}>
          <div className={styles.rewardHeader}>
            <span className={styles.rewardIcon}><Coins size={16} /></span>
            <span>Claimable rewards</span>
          </div>

          <div className={styles.rewardAmount}>
            <strong>
              {(
                node.onChainReward || 0
              ).toFixed(4)}
            </strong>
            <span>{TOKEN_SYMBOL}</span>
          </div>

          <dl className={styles.rewardStats}>
            <div className={styles.rewardStat}>
              <dt>Web2 earned</dt>
              <dd>
                {(
                  node.reward || 0
                ).toFixed(2)}{" "}
                {TOKEN_SYMBOL}
              </dd>
            </div>

            <div className={styles.rewardStat}>
              <dt>Status</dt>
              <dd className={claimable ? styles.ready : undefined}>
                {claimable
                  ? "Ready to claim"
                  : "Accumulating"}
              </dd>
            </div>

            <div className={styles.rewardStat}>
              <dt>Node status</dt>
              <dd>
                {node.syncing
                  ? "Syncing"
                  : "Online"}
              </dd>
            </div>
          </dl>

          {claimable ? (
            <button
              className={styles.claimBtn}
              onClick={handleClaim}
              disabled={claiming}
            >
              {claiming ? (
                <>
                  <Loader2
                    size={17}
                    className={
                      styles.spin
                    }
                  />
                  Claiming...
                </>
              ) : (
                <>
                  <CheckCircle2
                    size={17}
                  />
                  Claim rewards
                </>
              )}
            </button>
          ) : (
            <div
              className={styles.pendingBox}
            >
              Rewards will sync on-chain
              after reaching 10 {TOKEN_SYMBOL}
              {" "}threshold.
            </div>
          )}
        </section>
      </div>

      <div className={styles.bottomGrid}>
        <div className={styles.infoCard}>
          <span>Node ID</span>
          <strong>{node.nodeId || "--"}</strong>
        </div>

        <div className={styles.infoCard}>
          <span>Wallet</span>
          <strong>
            {walletAddress?.slice(0, 8)}
            ...
            {walletAddress?.slice(-6)}
          </strong>
        </div>

        <div className={styles.infoCard}>
          <span>Node account</span>
          <strong>
            {node.nodeAccount
              ? `${node.nodeAccount.slice(
                  0,
                  8
                )}...${node.nodeAccount.slice(-6)}`
              : "--"}
          </strong>
        </div>

        <div className={styles.infoCard}>
          <span>Last refresh</span>
          <strong>{formatTimeAgo(lastUpdated)}</strong>
        </div>
      </div>
    </div>
  );
}
