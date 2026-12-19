from contextlib import asynccontextmanager
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.agent_routes import agent_router
from api.cool_routes import cool_router
from api.digital_twin_routes import digital_twin_router
from api.equity_routes import equity_router
from api.explain_routes import explain_router
from api.optimize_routes import optimize_router
from api.predict_routes import predict_router
from api.research_routes import research_router
from api.routes import router
from api.satellite_routes import satellite_router
from api.sensor_routes import sensor_router
from api.urbanverse_routes import urbanverse_router
from db.sensor_db import init_sensor_db
from services.mqtt_ingestor import mqtt_ingestor


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_sensor_db()
    mqtt_ingestor.start()
    try:
        yield
    finally:
        mqtt_ingestor.stop()


app = FastAPI(
    title="EARTHOS Planetary, UrbanVerse, Satellite & SensorGrid API",
    description="Modular REST & WebSocket backend for EARTHOS.",
    version="0.4.0",
    lifespan=lifespan,
)

origins = os.getenv("EARTHOS_CORS_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(urbanverse_router)
app.include_router(satellite_router)
app.include_router(sensor_router)
app.include_router(predict_router)
app.include_router(cool_router)
app.include_router(agent_router)
app.include_router(optimize_router)
app.include_router(explain_router)
app.include_router(digital_twin_router)
app.include_router(research_router)
app.include_router(equity_router)
