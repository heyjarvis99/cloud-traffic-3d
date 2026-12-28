# 3D DevOps & Load Balancer Architecture Simulator

An interactive 3D web visualization built with **React**, **Vite**, and **Three.js (`@react-three/fiber` & `@react-three/drei`)** that simulates how web traffic (e.g., `GET https://google.com`) flows through modern cloud infrastructure and scales under load.

## Features
- **End-to-End 3D Request Flow**: `User Browser` → `DNS Resolver (UDP/53)` → `CDN / WAF Edge (Anycast)` → `Load Balancer & Reverse Proxy (TLS 1.3)` → `Compute Pool (EKS/EC2)` → `Redis Cache (RESP)`, `Database Cluster (SQL)`, and `S3 Object Storage (S3 REST)`.
- **Load-Balancing Algorithms**: Switch live between **Round Robin**, **Least Load**, and **Random** routing.
- **Auto-Scaling & Manual Pool Control**: Toggle **Auto-scaling** or manually add/remove servers (`1–6`), and tune per-server capacity (`req/s`).
- **Incident Simulation**: Trigger **Spike ×3** or **Crash server** to observe health-check removal, overload (`>100%` utilization), failed requests (`%`), and `p95` latency shifts.
- **Network Isolation & Inspector**: Displays `Public Subnet` and `Private VPC` zones, protocol labels on glowing conduits, and a click-to-inspect component panel.

## Run Locally
```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

http://localhost:5173/

