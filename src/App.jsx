import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html, Grid } from "@react-three/drei";
import * as THREE from "three";

const CORE_NODES = [
  {
    id: "client",
    name: "User Browser",
    role: "DNS Query -> HTTPS Request",
    ip: "192.168.1.24",
    zone: "Internet / Client",
    pos: [-13.5, 1.4, 0],
    color: "#38bdf8",
    details:
      "User hits google.com. Browser checks local/OS DNS cache, queries DNS resolver, then opens TCP + TLS 1.3 connection.",
  },
  {
    id: "dns",
    name: "DNS Resolver",
    role: "Domain -> IP Resolution",
    ip: "8.8.8.8 -> 142.250.190.78",
    zone: "Edge / Resolver",
    pos: [-8.6, 2.7, -1.6],
    color: "#a855f7",
    details:
      "Resolves google.com (NS -> A/AAAA record) via UDP/53 and returns the nearest Anycast Edge IP.",
  },
  {
    id: "cdn",
    name: "CDN / WAF Edge",
    role: "Static Cache + DDoS Shield",
    ip: "Anycast PoP (Edge)",
    zone: "Edge PoP",
    pos: [-4.4, 0.9, 2.6],
    color: "#f43f5e",
    details:
      "Serves cached JS/CSS/images near the user and filters malicious traffic before it reaches the origin VPC.",
  },
  {
    id: "lb",
    name: "Load Balancer & Proxy",
    role: "TLS Termination + LB Algorithm",
    ip: "10.0.1.10 (Public Subnet)",
    zone: "Public Subnet",
    pos: [-1.4, 1.5, -0.4],
    color: "#06b6d4",
    details:
      "Terminates HTTPS, runs health checks, and distributes traffic to backend servers using Round Robin, Least Load, or Random.",
  },
  {
    id: "cache",
    name: "Redis Cache",
    role: "In-Memory Hot Reads",
    ip: "10.0.15.8:6379",
    zone: "Private Data Subnet",
    pos: [9.2, 1.6, 0.4],
    color: "#ef4444",
    details:
      "Absorbs hot read queries in sub-millisecond memory, reducing pressure on the Database Cluster.",
  },
  {
    id: "db",
    name: "Database Cluster",
    role: "Primary + Read Replicas",
    ip: "10.0.20.15:5432",
    zone: "Private Data Subnet",
    pos: [11.0, 3.0, -3.5],
    color: "#f59e0b",
    details:
      "Stores transactional state. Under DB outage or high load, read replicas and circuit breakers protect availability.",
  },
  {
    id: "s3",
    name: "S3 Object Storage",
    role: "Media, Artifacts & Logs",
    ip: "s3.ap-south-1.amazonaws.com",
    zone: "Object / Storage Layer",
    pos: [10.8, 0.3, 3.8],
    color: "#ec4899",
    details:
      "Durable object store for static bundles, backups, and access/audit logs decoupled from compute.",
  },
];

function makeCurve(a, b, lift = 1.0) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const mid = start.clone().lerp(end, 0.5);
  mid.y += lift;
  return new THREE.CatmullRomCurve3([start, mid, end]);
}

function SubnetZones() {
  return (
    <group position={[0, -0.66, 0]}>
      <mesh position={[-1.4, 0, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.2, 6.2]} />
        <meshStandardMaterial color="#06b6d4" transparent opacity={0.07} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[7.4, 0, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.5, 9.4]} />
        <meshStandardMaterial color="#22c55e" transparent opacity={0.06} side={THREE.DoubleSide} />
      </mesh>
      <Html center position={[-1.4, 0.12, -3.3]}>
        <div style={styles.zoneTag}>PUBLIC SUBNET • 10.0.1.0/24</div>
      </Html>
      <Html center position={[7.4, 0.12, -4.8]}>
        <div style={styles.zoneTag}>PRIVATE VPC • LB / COMPUTE / CACHE / DB</div>
      </Html>
    </group>
  );
}

function ConduitTube({ curve, color, label }) {
  const geom = useMemo(() => new THREE.TubeGeometry(curve, 28, 0.036, 8, false), [curve]);
  const mid = useMemo(() => curve.getPointAt(0.5), [curve]);

  return (
    <group>
      <mesh geometry={geom}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.28}
          roughness={0.35}
          metalness={0.6}
        />
      </mesh>
      {label && (
        <Html center position={[mid.x, mid.y + 0.32, mid.z]}>
          <div style={styles.protoTag}>{label}</div>
        </Html>
      )}
    </group>
  );
}

function CoreNodeMesh({ node, isSelected, onSelect, isDown }) {
  const groupRef = useRef();
  const ringRef = useRef();
  const activeColor = isDown ? "#ef4444" : node.color;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.position.y = node.pos[1] + Math.sin(t * 1.8 + node.pos[0]) * 0.05;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * (isDown ? 2.5 : 0.8);
    }
  });

  const renderBody = () => {
    if (node.id === "db" || node.id === "cache") {
      return (
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.75, 0.75, 1.25, 24]} />
          <meshStandardMaterial
            color={activeColor}
            roughness={0.25}
            metalness={0.5}
            emissive={activeColor}
            emissiveIntensity={isDown ? 0.9 : isSelected ? 0.6 : 0.22}
          />
        </mesh>
      );
    }
    if (node.id === "dns") {
      return (
        <mesh castShadow receiveShadow>
          <octahedronGeometry args={[0.88, 0]} />
          <meshStandardMaterial
            color={activeColor}
            roughness={0.25}
            metalness={0.55}
            emissive={activeColor}
            emissiveIntensity={isSelected ? 0.6 : 0.25}
          />
        </mesh>
      );
    }
    return (
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.5, 1.0, 1.2]} />
        <meshStandardMaterial
          color={activeColor}
          roughness={0.28}
          metalness={0.48}
          emissive={activeColor}
          emissiveIntensity={isSelected ? 0.6 : 0.22}
        />
      </mesh>
    );
  };

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node);
      }}
    >
      <group ref={groupRef} position={node.pos}>
        {renderBody()}
        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.62, 0]}>
          <torusGeometry args={[1.05, 0.03, 8, 32]} />
          <meshStandardMaterial
            color={activeColor}
            emissive={activeColor}
            emissiveIntensity={isDown || isSelected ? 1.5 : 0.55}
          />
        </mesh>
        <Html center position={[0, 1.35, 0]}>
          <div
            style={{
              ...styles.nodeTag,
              borderColor: isDown ? "#ef4444" : "rgba(71, 85, 105, 0.85)",
            }}
          >
            <div style={styles.nodeTagTitle}>
              <span style={{ ...styles.dot, backgroundColor: activeColor }} />
              {node.name} {isDown ? "(DOWN)" : ""}
            </div>
            <div style={styles.nodeTagIp}>{node.ip}</div>
          </div>
        </Html>
      </group>
    </group>
  );
}

function ComputePoolNodes({ pool, selectedId, onSelect }) {
  return (
    <group>
      {pool.map((srv) => {
        const isCrashed = srv.crashed;
        const isSelected = selectedId === srv.id;
        const color = isCrashed ? "#ef4444" : srv.loadPct > 90 ? "#f97316" : "#22c55e";

        return (
          <group
            key={srv.id}
            position={srv.pos}
            onClick={(e) => {
              e.stopPropagation();
              onSelect({
                id: srv.id,
                name: srv.name,
                role: `Compute Node (${srv.speedLabel}) • Load ${srv.loadPct}%`,
                ip: `10.0.10.${10 + srv.index}`,
                zone: "Private Compute Subnet (EKS/EC2)",
                details: isCrashed
                  ? "Server is CRASHED. Load balancer health checks flag it unhealthy and drop/reroute traffic."
                  : `Handles ${srv.shareRps} req/s out of ${srv.capacity} req/s capacity. Utilization: ${srv.loadPct}%.`,
              });
            }}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.25, 0.82, 1.0]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={isCrashed ? 0.85 : isSelected ? 0.65 : 0.25}
                roughness={0.3}
                metalness={0.45}
              />
            </mesh>
            <Html center position={[0, 1.02, 0]}>
              <div
                style={{
                  ...styles.miniTag,
                  borderColor: isCrashed ? "#ef4444" : isSelected ? "#38bdf8" : "#334155",
                }}
              >
                <div style={{ fontWeight: 700, color: isCrashed ? "#fca5a5" : "#f8fafc" }}>
                  {srv.name} {isCrashed ? "✕" : `${srv.loadPct}%`}
                </div>
                <div style={{ fontSize: 8.5, color: "#94a3b8" }}>
                  {srv.speedLabel} • {srv.shareRps} rps
                </div>
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function PacketStream({ curves, packetCount, speed, isCritical }) {
  const instRef = useRef();
  const seeds = useMemo(
    () =>
      Array.from({ length: 110 }, (_, i) => ({
        offset: (i * 0.137) % 1,
        lane: i % 3,
        isReturn: i % 4 === 0,
      })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = isCritical ? "#f87171" : "#38bdf8";

  useFrame(({ clock }) => {
    if (!instRef.current) return;
    const t = clock.getElapsedTime() * 0.17 * speed;

    for (let i = 0; i < 110; i++) {
      if (i >= packetCount) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        instRef.current.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const rawP = (t + seeds[i].offset) % 1;
      const p = seeds[i].isReturn ? 1 - rawP : rawP;
      let point;

      if (p < 0.2) {
        point = curves.c1.getPointAt(p / 0.2);
      } else if (p < 0.4) {
        point = curves.c2.getPointAt((p - 0.2) / 0.2);
      } else if (p < 0.6) {
        point = curves.c3.getPointAt((p - 0.4) / 0.2);
      } else if (p < 0.8) {
        const srvCurve = curves.cToSrv[seeds[i].lane % curves.cToSrv.length] || curves.c4;
        point = srvCurve.getPointAt((p - 0.6) / 0.2);
      } else {
        const sub = (p - 0.8) / 0.2;
        if (seeds[i].lane === 0) point = curves.cCache.getPointAt(sub);
        else if (seeds[i].lane === 1) point = curves.cS3.getPointAt(sub);
        else point = curves.cDB.getPointAt(sub);
      }

      dummy.position.copy(point);
      dummy.scale.setScalar(seeds[i].isReturn ? 0.11 : 0.15);
      dummy.updateMatrix();
      instRef.current.setMatrixAt(i, dummy.matrix);
    }
    instRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={instRef} args={[null, null, 110]}>
      <sphereGeometry args={[1, 12, 12]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} />
    </instancedMesh>
  );
}

function CameraController({ controlsRef, resetTrigger }) {
  const { camera } = useThree();
  useEffect(() => {
    if (resetTrigger === 0) return;
    camera.position.set(1, 11, 23.5);
    if (controlsRef.current) {
      controlsRef.current.target.set(0.5, 1.2, 0);
      controlsRef.current.update();
    }
  }, [resetTrigger, camera, controlsRef]);
  return null;
}

function computePoolState({ trafficRps, serverCount, capacityPerServer, algo, crashedIdx, autoScale }) {
  const effectiveCount = autoScale
    ? Math.min(6, Math.max(serverCount, Math.ceil(trafficRps / Math.max(50, capacityPerServer))))
    : serverCount;

  const speedFactors = [1.0, 0.65, 1.25, 0.9, 1.15, 0.8];
  const rawServers = Array.from({ length: effectiveCount }, (_, idx) => {
    const sf = speedFactors[idx % speedFactors.length];
    const zOffset = (idx - (effectiveCount - 1) / 2) * 1.95;
    return {
      id: `srv-${idx}`,
      index: idx,
      name: `web-${idx + 1}`,
      pos: [4.2, 1.4, zOffset],
      capacity: capacityPerServer,
      speedFactor: sf,
      speedLabel: `×${sf}`,
      crashed: crashedIdx === idx,
      shareRps: 0,
      loadPct: 0,
    };
  });

  const healthy = rawServers.filter((s) => !s.crashed);
  if (healthy.length > 0) {
    if (algo === "round_robin") {
      const perNode = Math.round(trafficRps / healthy.length);
      healthy.forEach((s) => {
        s.shareRps = perNode;
      });
    } else if (algo === "least_load") {
      // Weighted towards higher capacity / faster nodes so utilization stays balanced
      const totalWeight = healthy.reduce((acc, s) => acc + s.speedFactor, 0);
      healthy.forEach((s) => {
        s.shareRps = Math.round((trafficRps * s.speedFactor) / totalWeight);
      });
    } else {
      // Random distribution with slight variance
      const weights = healthy.map((_, i) => 0.75 + ((i * 37) % 50) / 100);
      const sumW = weights.reduce((a, b) => a + b, 0);
      healthy.forEach((s, i) => {
        s.shareRps = Math.round((trafficRps * weights[i]) / sumW);
      });
    }
  }

  let servedRps = 0;
  let droppedRps = 0;

  rawServers.forEach((s) => {
    if (s.crashed) {
      s.shareRps = 0;
      s.loadPct = 0;
      return;
    }
    const maxCap = Math.round(s.capacity * s.speedFactor);
    const handled = Math.min(s.shareRps, maxCap);
    const overflow = Math.max(0, s.shareRps - maxCap);
    servedRps += handled;
    droppedRps += overflow;
    s.loadPct = Math.min(140, Math.round((s.shareRps / Math.max(1, maxCap)) * 100));
  });

  if (healthy.length === 0) {
    droppedRps = trafficRps;
    servedRps = 0;
  }

  const failedPct = trafficRps > 0 ? ((droppedRps / trafficRps) * 100).toFixed(1) : "0.0";
  const avgLoad =
    healthy.length > 0
      ? Math.round(healthy.reduce((acc, s) => acc + s.loadPct, 0) / healthy.length)
      : 0;
  const p95Sec = (0.18 + Math.max(0, avgLoad - 60) * 0.015 + (healthy.length === 0 ? 1.5 : 0)).toFixed(2);

  return {
    servers: rawServers,
    healthyCount: healthy.length,
    totalCount: rawServers.length,
    servedRps,
    failedPct,
    p95Sec,
    eventNote:
      healthy.length === 0
        ? "All compute servers down — 503 Service Unavailable at Load Balancer."
        : crashedIdx !== null
        ? `web-${crashedIdx + 1} crashed — health check removed it; ${healthy.length} server(s) handling load.`
        : autoScale && rawServers.length > serverCount
        ? `Auto-scaling expanded pool from ${serverCount} to ${rawServers.length} servers for ${trafficRps} req/s.`
        : `Routing ${trafficRps} req/s via ${algo.replace("_", " ")} across ${healthy.length} healthy servers.`,
  };
}

const styles = {
  shell: {
    position: "relative",
    width: "100vw",
    height: "100vh",
    overflow: "hidden",
    background: "#030712",
    color: "#f1f5f9",
    fontFamily: "system-ui, -apple-system, sans-serif",
    userSelect: "none",
  },
  hudLeft: {
    position: "fixed",
    top: 12,
    left: 12,
    zIndex: 20,
    width: 312,
    maxHeight: "calc(100vh - 24px)",
    overflowY: "auto",
    padding: 13,
    borderRadius: 14,
    background: "rgba(15, 23, 42, 0.93)",
    border: "1px solid rgba(51, 65, 85, 0.9)",
    backdropFilter: "blur(10px)",
    boxShadow: "0 20px 40px rgba(0, 0, 0, 0.5)",
  },
  hudRight: {
    position: "fixed",
    bottom: 12,
    right: 12,
    zIndex: 20,
    width: 304,
    padding: 13,
    borderRadius: 14,
    background: "rgba(15, 23, 42, 0.93)",
    border: "1px solid rgba(51, 65, 85, 0.9)",
    backdropFilter: "blur(10px)",
    boxShadow: "0 20px 40px rgba(0, 0, 0, 0.5)",
  },
  topRightBar: {
    position: "fixed",
    top: 12,
    right: 12,
    zIndex: 20,
    display: "flex",
    gap: 8,
  },
  headerRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 },
  eyebrow: { fontSize: 10.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "#38bdf8" },
  pill: { fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 999 },
  section: { marginTop: 10, paddingTop: 9, borderTop: "1px solid rgba(30, 41, 59, 0.9)" },
  labelRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, marginBottom: 4 },
  monoVal: { fontFamily: "ui-monospace, SFMono-Regular, monospace", fontWeight: 700, color: "#7dd3fc", fontSize: 11 },
  slider: { width: "100%", accentColor: "#38bdf8", cursor: "pointer" },
  grid3: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5, marginTop: 4 },
  stepControls: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 4 },
  sqBtn: {
    width: 28,
    height: 24,
    borderRadius: 6,
    border: "1px solid #334155",
    background: "#1e293b",
    color: "#f8fafc",
    fontWeight: 700,
    cursor: "pointer",
  },
  btn: {
    padding: "5px 4px",
    fontSize: 10,
    fontWeight: 600,
    borderRadius: 6,
    border: "1px solid #334155",
    background: "#1e293b",
    color: "#cbd5e1",
    cursor: "pointer",
  },
  btnActive: {
    padding: "5px 4px",
    fontSize: 10,
    fontWeight: 700,
    borderRadius: 6,
    border: "1px solid #38bdf8",
    background: "rgba(56, 189, 248, 0.22)",
    color: "#bae6fd",
    cursor: "pointer",
  },
  actionBtn: {
    flex: 1,
    padding: "6px 6px",
    fontSize: 10,
    fontWeight: 700,
    borderRadius: 7,
    border: "1px solid #475569",
    background: "#1e293b",
    color: "#f8fafc",
    cursor: "pointer",
  },
  resetBtn: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid #334155",
    background: "rgba(15, 23, 42, 0.92)",
    color: "#e2e8f0",
    fontSize: 11,
    fontWeight: 600,
    cursor: "pointer",
  },
  metricsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: 5,
    marginTop: 10,
    paddingTop: 9,
    borderTop: "1px solid #1e293b",
    textAlign: "center",
  },
  mCard: { padding: "5px 2px", borderRadius: 7, background: "rgba(2, 6, 23, 0.8)", border: "1px solid #1e293b" },
  eventBox: {
    marginTop: 9,
    padding: "6px 8px",
    borderRadius: 8,
    background: "rgba(2, 6, 23, 0.85)",
    border: "1px solid #1e293b",
    fontSize: 10,
    color: "#94a3b8",
    lineHeight: 1.4,
  },
  nodeTag: {
    padding: "4px 8px",
    borderRadius: 7,
    background: "rgba(2, 6, 23, 0.92)",
    border: "1px solid rgba(71, 85, 105, 0.85)",
    color: "#f8fafc",
    fontSize: 10,
    whiteSpace: "nowrap",
    pointerEvents: "none",
  },
  nodeTagTitle: { display: "flex", alignItems: "center", gap: 5, fontWeight: 700 },
  nodeTagIp: { fontSize: 9, fontFamily: "monospace", color: "#7dd3fc", marginTop: 1 },
  miniTag: {
    padding: "3px 6px",
    borderRadius: 6,
    background: "rgba(2, 6, 23, 0.92)",
    border: "1px solid #334155",
    fontSize: 9,
    whiteSpace: "nowrap",
    pointerEvents: "none",
    textAlign: "center",
  },
  protoTag: {
    padding: "1px 5px",
    borderRadius: 4,
    background: "rgba(15, 23, 42, 0.9)",
    border: "1px solid #334155",
    color: "#94a3b8",
    fontSize: 9,
    fontFamily: "monospace",
    whiteSpace: "nowrap",
    pointerEvents: "none",
  },
  zoneTag: {
    padding: "2px 7px",
    borderRadius: 5,
    background: "rgba(2, 6, 23, 0.75)",
    border: "1px solid rgba(51, 65, 85, 0.7)",
    color: "#64748b",
    fontSize: 9,
    fontFamily: "monospace",
    whiteSpace: "nowrap",
    pointerEvents: "none",
  },
  dot: { width: 6, height: 6, borderRadius: "50%", display: "inline-block" },
};

export default function App() {
  const [trafficRps, setTrafficRps] = useState(600);
  const [serverCount, setServerCount] = useState(3);
  const [capacityPerServer, setCapacityPerServer] = useState(250);
  const [algo, setAlgo] = useState("round_robin");
  const [autoScale, setAutoScale] = useState(false);
  const [crashedIdx, setCrashedIdx] = useState(null);
  const [selected, setSelected] = useState(CORE_NODES[3]);
  const [resetTrigger, setResetTrigger] = useState(0);
  const controlsRef = useRef();

  const poolState = useMemo(
    () =>
      computePoolState({
        trafficRps,
        serverCount,
        capacityPerServer,
        algo,
        crashedIdx,
        autoScale,
      }),
    [trafficRps, serverCount, capacityPerServer, algo, crashedIdx, autoScale]
  );

  const posById = useMemo(
    () => Object.fromEntries(CORE_NODES.map((n) => [n.id, n.pos])),
    []
  );

  const curves = useMemo(() => {
    const cToSrv = poolState.servers.map((s) => makeCurve(posById.lb, s.pos, 0.75));
    const anchor = poolState.servers[0]?.pos || [4.2, 1.4, 0];
    return {
      c1: makeCurve(posById.client, posById.dns, 1.0),
      c2: makeCurve(posById.dns, posById.cdn, 0.8),
      c3: makeCurve(posById.cdn, posById.lb, 0.9),
      c4: makeCurve(posById.lb, anchor, 0.8),
      cToSrv,
      cCache: makeCurve(anchor, posById.cache, 0.7),
      cDB: makeCurve(anchor, posById.db, 1.1),
      cS3: makeCurve(anchor, posById.s3, 0.9),
    };
  }, [posById, poolState.servers]);

  const handleCrashToggle = () => {
    if (poolState.totalCount === 0) return;
    if (crashedIdx === null) {
      setCrashedIdx(Math.min(1, poolState.totalCount - 1));
    } else {
      setCrashedIdx(null);
    }
  };

  const handleReset = () => {
    setTrafficRps(600);
    setServerCount(3);
    setCapacityPerServer(250);
    setAlgo("round_robin");
    setAutoScale(false);
    setCrashedIdx(null);
  };

  const packetCount = Math.min(105, Math.max(8, Math.round(trafficRps / 22)));
  const speed = Math.min(2.2, Math.max(0.45, 0.45 + trafficRps / 1200));
  const isCritical = Number(poolState.failedPct) > 0;

  return (
    <div style={styles.shell}>
      <div style={styles.topRightBar}>
        <button onClick={() => setResetTrigger((n) => n + 1)} style={styles.resetBtn}>
          Reset Camera
        </button>
      </div>

      <div style={styles.hudLeft}>
        <div style={styles.headerRow}>
          <span style={styles.eyebrow}>3D DevOps + Load Balancer</span>
          <span
            style={{
              ...styles.pill,
              background: isCritical ? "rgba(239,68,68,0.2)" : "rgba(34,197,94,0.18)",
              color: isCritical ? "#fca5a5" : "#86efac",
              border: `1px solid ${isCritical ? "#ef4444" : "#22c55e"}`,
            }}
          >
            {isCritical ? `${poolState.failedPct}% FAIL` : "HEALTHY"}
          </span>
        </div>

        {/* Traffic Slider */}
        <div style={styles.section}>
          <div style={styles.labelRow}>
            <span>Traffic (google.com)</span>
            <span style={styles.monoVal}>{trafficRps} req/s</span>
          </div>
          <input
            type="range"
            min={10}
            max={2400}
            step={10}
            value={trafficRps}
            onChange={(e) => setTrafficRps(Number(e.target.value))}
            style={styles.slider}
          />
        </div>

        {/* Server Count & Auto-Scaling */}
        <div style={styles.section}>
          <div style={styles.labelRow}>
            <span>Servers ({poolState.totalCount} active)</span>
            <label style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={autoScale}
                onChange={(e) => setAutoScale(e.target.checked)}
              />
              <span>Auto-scaling</span>
            </label>
          </div>
          <div style={styles.stepControls}>
            <button
              style={styles.sqBtn}
              onClick={() => setServerCount((c) => Math.max(1, c - 1))}
            >
              -
            </button>
            <span style={styles.monoVal}>
              {autoScale ? `${poolState.totalCount} (Auto)` : `${serverCount} (Manual)`}
            </span>
            <button
              style={styles.sqBtn}
              onClick={() => setServerCount((c) => Math.min(6, c + 1))}
            >
              +
            </button>
          </div>
        </div>

        {/* Capacity per server */}
        <div style={styles.section}>
          <div style={styles.labelRow}>
            <span>Capacity per server</span>
            <span style={styles.monoVal}>{capacityPerServer} req/s</span>
          </div>
          <input
            type="range"
            min={100}
            max={600}
            step={25}
            value={capacityPerServer}
            onChange={(e) => setCapacityPerServer(Number(e.target.value))}
            style={styles.slider}
          />
        </div>

        {/* Algorithm */}
        <div style={styles.section}>
          <div style={styles.labelRow}>
            <span>Load-balancing algorithm</span>
          </div>
          <div style={styles.grid3}>
            {[
              { id: "round_robin", label: "Round robin" },
              { id: "least_load", label: "Least load" },
              { id: "random", label: "Random" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setAlgo(item.id)}
                style={algo === item.id ? styles.btnActive : styles.btn}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Spike / Crash / Reset */}
        <div style={{ display: "flex", gap: 5, marginTop: 10 }}>
          <button
            style={styles.actionBtn}
            onClick={() => setTrafficRps((r) => Math.min(2400, r * 3))}
          >
            Spike ×3
          </button>
          <button
            style={{
              ...styles.actionBtn,
              borderColor: crashedIdx !== null ? "#ef4444" : "#475569",
              color: crashedIdx !== null ? "#fca5a5" : "#f8fafc",
            }}
            onClick={handleCrashToggle}
          >
            {crashedIdx !== null ? "Recover" : "Crash server"}
          </button>
          <button style={styles.actionBtn} onClick={handleReset}>
            Reset
          </button>
        </div>

        {/* Metrics */}
        <div style={styles.metricsGrid}>
          <div style={styles.mCard}>
            <div style={{ fontSize: 8.5, color: "#94a3b8" }}>SERVED/S</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#4ade80" }}>
              {poolState.servedRps}
            </div>
          </div>
          <div style={styles.mCard}>
            <div style={{ fontSize: 8.5, color: "#94a3b8" }}>FAILED</div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: isCritical ? "#f87171" : "#e2e8f0",
              }}
            >
              {poolState.failedPct}%
            </div>
          </div>
          <div style={styles.mCard}>
            <div style={{ fontSize: 8.5, color: "#94a3b8" }}>P95</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#fbbf24" }}>
              {poolState.p95Sec}s
            </div>
          </div>
          <div style={styles.mCard}>
            <div style={{ fontSize: 8.5, color: "#94a3b8" }}>POOL</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#38bdf8" }}>
              {poolState.healthyCount}/{poolState.totalCount}
            </div>
          </div>
        </div>

        <div style={styles.eventBox}>
          <strong style={{ color: "#e2e8f0" }}>What just happened: </strong>
          {poolState.eventNote}
        </div>
      </div>

      {selected && (
        <div style={styles.hudRight}>
          <div style={{ fontSize: 10, textTransform: "uppercase", color: "#94a3b8" }}>
            {selected.zone}
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: "#fff", marginTop: 2 }}>
            {selected.name}
          </div>
          {selected.ip && (
            <div style={{ fontSize: 11, fontFamily: "monospace", color: "#7dd3fc" }}>
              {selected.ip}
            </div>
          )}
          <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>{selected.role}</div>
          <p style={{ fontSize: 11.5, color: "#e2e8f0", marginTop: 8, lineHeight: 1.45 }}>
            {selected.details}
          </p>
        </div>
      )}

      <Canvas
        shadows
        camera={{ position: [1, 11, 23.5], fov: 44 }}
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={["#030712"]} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[8, 16, 10]} intensity={1.5} castShadow />
        <pointLight position={[-6, 5, 4]} intensity={0.8} color="#38bdf8" />
        <pointLight position={[6, 5, -4]} intensity={0.8} color="#a855f7" />

        <Grid
          position={[0, -0.7, 0]}
          args={[44, 44]}
          cellColor="#1e293b"
          sectionColor="#334155"
          fadeDistance={40}
        />

        <SubnetZones />

        <ConduitTube curve={curves.c1} color="#a855f7" label="UDP/53" />
        <ConduitTube curve={curves.c2} color="#f43f5e" label="Anycast" />
        <ConduitTube curve={curves.c3} color="#06b6d4" label="TLS 1.3" />
        {curves.cToSrv.map((c, i) => (
          <ConduitTube
            key={i}
            curve={c}
            color={poolState.servers[i]?.crashed ? "#ef4444" : "#22c55e"}
            label={i === 0 ? algo.replace("_", " ").toUpperCase() : null}
          />
        ))}
        <ConduitTube curve={curves.cCache} color="#ef4444" label="RESP" />
        <ConduitTube curve={curves.cDB} color="#f59e0b" label="SQL" />
        <ConduitTube curve={curves.cS3} color="#ec4899" label="S3 REST" />

        {CORE_NODES.map((node) => (
          <CoreNodeMesh
            key={node.id}
            node={node}
            isSelected={selected?.id === node.id}
            onSelect={setSelected}
            isDown={false}
          />
        ))}

        <ComputePoolNodes
          pool={poolState.servers}
          selectedId={selected?.id}
          onSelect={setSelected}
        />

        <PacketStream
          curves={curves}
          packetCount={packetCount}
          speed={speed}
          isCritical={isCritical}
        />

        <OrbitControls ref={controlsRef} enableDamping target={[0.5, 1.2, 0]} />
        <CameraController controlsRef={controlsRef} resetTrigger={resetTrigger} />
      </Canvas>
    </div>
  );
}
