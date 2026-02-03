"""
TradePaste V1 - FastAPI Backend
Crypto-first Executable Intent Platform
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.routers import intents, auth, execution, venues

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print("TradePaste V1 starting up...")
    yield
    # Shutdown
    print("TradePaste V1 shutting down...")

app = FastAPI(
    title="TradePaste",
    description="Executable Trade Intent Platform - Crypto First",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure properly in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(intents.router, prefix="/api/intents", tags=["Intents"])
app.include_router(execution.router, prefix="/api/execution", tags=["Execution"])
app.include_router(venues.router, prefix="/api/venues", tags=["Venues"])

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "version": "1.0.0", "platform": "TradePaste V1"}

@app.get("/")
async def root():
    return {
        "name": "TradePaste",
        "version": "1.0.0",
        "description": "Executable Trade Intent Platform",
        "docs": "/docs"
    }
