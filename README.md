<div align="center">

# 🌍 EARTHOS

### **ONE PLANET. INFINITE INTELLIGENCE.**

*A next-generation Planetary Intelligence Platform & Autonomous Urban Climate Digital Twin.*

[![React](https://img.shields.io/badge/React-19-06b6d4?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.10+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge)](LICENSE)

</div>

---

## Overview

**EARTHOS** unifies interactive 3D planetary visualization, live Earth observation telemetry, a georeferenced 3D urban digital twin (initial study region: **Kolkata, India**), spatial machine learning, climate intervention simulation, OR-Tools budget optimization, and explainable AI into one cohesive scientific command interface.

> [!IMPORTANT]
> **Scientific Data Provenance:** EARTHOS strictly separates **`VERIFIED_LIVE`** / **`OBSERVED`** measurements from **`DEMO_DATA`** / **`MODELLED`** estimates across every UI badge, map tooltip, and API response.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Feeds["Live Open-Access Feeds"]
        USGS["USGS M4.5+ Earthquakes"]
        EONET["NASA EONET Events"]
        OM["Open-Meteo Weather, AQ & Marine"]
        OSM["CartoDB / OSM Tiles"]
        STAC["Sentinel-2 / Landsat STAC"]
    end

    subgraph Frontend["Frontend (React 19 + Three.js / R3F)"]
        Globe["3D Earth Engine (7 GLSL Modes)"]
        Twin["Kolkata 3D UrbanVerse"]
        Labs["Predict / Cool / Optimize / Explain"]
    end

    subgraph Backend["FastAPI Scientific Backend (:8000)"]
        API["REST & WebSocket API"]
        ML["Spatial ML & SHAP Engine"]
        Sim["Climate Intervention & OR-Tools"]
        IoT["SensorGrid MQTT & SQLite"]
    end

    Feeds --> Frontend
    Feeds --> Backend
    Frontend <-->|"Vite /api Proxy"| API
    API --> ML
    API --> Sim
    API --> IoT
```

---

## 7 Live 3D Globe Spectrum Modes

Switchable in real time via custom GLSL fragment shaders in [`EarthMaterial.tsx`](src/components/planet/EarthMaterial.tsx):

| Mode | Description |
| :--- | :--- |
| **`NATURAL`** | NASA Blue Marble day surface, Black Marble night city lights, ocean specular glint & twilight terminator |
| **`THERMAL`** | Infrared surface heat ramp driven by solar insolation, aridity/albedo, ocean damping & elevation cooling |
| **`TOPO`** | Topographic & bathymetric hypsometry (abyssal ocean → continental shelf → lowlands → alpine peaks) |
| **`NDVI`** | Biosphere vegetation greenness index highlighting dense forests, grasslands, and arid zones |
| **`NIGHT`** | Nocturnal Black Marble telemetry emphasizing global urban corridors and illuminated coastlines |
| **`HYDRO`** | Ocean bathymetry, continental shelves, and specular marine basins |
| **`TACTICAL`** | Midnight-navy mission-control HUD with glowing cyan elevation contour lines |

---

## Platform Modules

| Module | Capabilities |
| :--- | :--- |
| **Command Center & Explore** | Interactive 3D globe, camera presets, lat/lon cursor telemetry, and multi-feed live planetary markers |
| **UrbanVerse (Kolkata 3D)** | Georeferenced 3D city twin with CartoDB Dark Matter OSM tiles, Hooghly River, arterial roads, and UHI heatmap |
| **Satellite Intelligence** | `NDVI`, `NDWI`, `LST`, `LULC`, and `Time Machine` comparison with FastAPI raster engine + client `<canvas>` fallback |
| **SensorGrid** | ESP32 + BME280 + DS18B20 IoT pipeline (MQTT + SQLite + WebSocket) across 9 Kolkata monitoring nodes (`KOL-DEMO-01` – `09`) |
| **Predict & Explain** | Spatial ML heat modeling (LST & air temperature kept separate) with spatial/temporal validation, SHAP attribution & counterfactuals |
| **Cool, Optimize & Autonomy** | Cooling intervention simulator, Google OR-Tools budget allocator, and tool-using climate research agent |
| **Living City, Research & Equity** | Continuous digital twin state, reproducible experiments, and heat-exposure equity overlays |

---

## Quick Start

### One-Command Launcher (Windows PowerShell)

```powershell
.\start_earthos.ps1
```

Starts both the **FastAPI backend** (`http://127.0.0.1:8000`) and **Vite frontend** (`http://localhost:5173`).

### Manual Setup

```bash
# 1. Backend
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000

# 2. Frontend (in a second terminal)
npm install
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **API Health:** `http://127.0.0.1:8000/api/v1/health`

---

## Repository Structure

```text
EARTHOS/
├── .github/workflows/     # GitHub Actions CI (lint + TypeScript + Vite build)
├── public/textures/       # Local NASA Blue/Black Marble, topology, specular & cloud maps
├── src/
│   ├── components/
│   │   ├── globe/         # WebGL canvas & fallback boundary
│   │   ├── planet/        # 7-mode GLSL EarthMaterial, Atmosphere, Clouds, Grid, Controls
│   │   ├── urbanverse/    # KolkataCity3D, OSM tile ground loader, UrbanFutureLab
│   │   └── ...            # Layout, navigation, panels, search, badges
│   ├── pages/             # Lazy-loaded workspaces for all EARTHOS modules
│   ├── services/          # Live USGS/NASA/Open-Meteo feeds & FastAPI clients
│   └── store/             # Zustand state stores
├── backend/               # FastAPI API, spatial ML, OR-Tools optimizer, SensorGrid DB
├── infrastructure/mqtt/   # Mosquitto broker & ACL config
├── start_earthos.ps1      # Unified local launcher
├── LICENSE                # MIT License
└── README.md
```
