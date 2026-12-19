# EARTHOS

> **ONE PLANET. INFINITE INTELLIGENCE.**

EARTHOS is a modular planetary intelligence platform and urban climate digital twin built with **React, TypeScript, Three.js / React Three Fiber, Tailwind CSS**, and a **Python FastAPI** scientific backend.

---

## Core Modules

| Module | Capability |
| :--- | :--- |
| **Command Center & Explore** | Interactive 3D Earth with NASA Blue Marble / Black Marble textures, Fresnel atmosphere, rotating clouds, day/night terminator, and **7 GPU-shader spectrum modes** (`NATURAL`, `THERMAL`, `TOPO`, `NDVI`, `NIGHT`, `HYDRO`, `TACTICAL`). |
| **Live Global Telemetry** | Real-time feeds from **USGS Earthquakes** (M4.5+), **NASA EONET** (wildfires & severe storms), **Open-Meteo Global Climate Stations**, and **Open-Meteo Marine Buoys**. |
| **UrbanVerse (Kolkata 3D)** | Georeferenced 3D Kolkata digital twin with OpenStreetMap CartoDB Dark Matter tiles, Hooghly River & arterial corridors, 3D building extrusions, and Urban Heat Island simulation. |
| **Satellite Intelligence** | Sentinel-2 / Landsat spectral index processing (`NDVI`, `NDWI`, `LST`, `LULC`, `Time Machine`) with FastAPI raster engine and client-side `<canvas>` fallback. |
| **SensorGrid** | ESP32 + BME280 + DS18B20 IoT ingestion pipeline (MQTT / SQLite / FastAPI WebSocket) across 9 Kolkata monitoring nodes (`KOL-DEMO-01` – `KOL-DEMO-09`). |
| **Predict & Explain** | Spatial ML urban heat modeling (LST & near-surface air temperature separated) with spatial/temporal validation, SHAP-style feature attribution, and counterfactuals. |
| **Cool, Optimize & Autonomy** | Climate intervention lab (tree canopy, cool/green roofs, shaded corridors), OR-Tools budget optimizer, and tool-using climate research agent. |
| **Living City, Research & Equity** | Continuous digital twin state, reproducible research experiments, and heat-exposure equity overlays. |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Three.js, React Three Fiber, Drei, Zustand, Lucide React
- **Backend:** Python 3.10+, FastAPI, Uvicorn, NumPy, Pandas, Scikit-learn, OR-Tools, SQLAlchemy, Paho MQTT
- **Data Provenance:** Every metric and marker explicitly distinguishes **`VERIFIED_LIVE`** / **`OBSERVED`** from **`DEMO_DATA`** / **`MODELLED`**.

---

## Quick Start (Local)

### Option 1: One-Command Launcher (Windows PowerShell)

```powershell
.\start_earthos.ps1
```

Starts both the FastAPI backend (`http://127.0.0.1:8000`) and Vite dev server (`http://localhost:5173`).

### Option 2: Manual Startup

**1. Backend (FastAPI)**
```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**2. Frontend (Vite + React)**
```bash
npm install
npm run dev
```

Open `http://localhost:5173`. API health check: `http://127.0.0.1:8000/api/v1/health`.
