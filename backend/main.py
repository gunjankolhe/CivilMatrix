from __future__ import annotations

import logging
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logger = logging.getLogger("civilmatrix")

from solvers.calculus import (
    compute_taylor_series,
    compute_mean_value,
    compute_lhospital,
    compute_fourier_load,
)
from solvers.partial_diff import compute_partial_derivatives, compute_beam_sensitivity
from solvers.optimization import (
    compute_jacobian,
    compute_error_approximation,
    optimize_beam_section,
)
from solvers.matrices import analyze_matrix
from solvers.eigen import analyze_eigen, analyze_shear_building_vibration
from solvers.truss import solve_truss_2d

app = FastAPI(title="CIVILMATRIX Engineering Math & Structural API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "https://frontend-cyan-eight-48.vercel.app",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "engine": "NumPy + SciPy + SymPy"}


# --- Module 1: Calculus & Fourier ---
class TaylorRequest(BaseModel):
    expr: str = Field(default="sin(x)", max_length=200)
    center: float = 0.0
    order: int = Field(default=5, ge=1, le=15)
    x_min: float = -6.28
    x_max: float = 6.28


@app.post("/api/calculus/taylor")
def api_taylor(req: TaylorRequest):
    try:
        return compute_taylor_series(req.expr, req.center, req.order, req.x_min, req.x_max)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


class MVTRequest(BaseModel):
    expr: str = "x**3 - 3*x + 2"
    a: float = -1.0
    b: float = 2.0


@app.post("/api/calculus/mvt")
def api_mvt(req: MVTRequest):
    try:
        return compute_mean_value(req.expr, req.a, req.b)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


class LHospitalRequest(BaseModel):
    numerator: str = "sin(x) - x"
    denominator: str = "x**3"
    point: float = 0.0


@app.post("/api/calculus/lhospital")
def api_lhospital(req: LHospitalRequest):
    try:
        return compute_lhospital(req.numerator, req.denominator, req.point)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


class FourierRequest(BaseModel):
    pattern: str = Field(default="square", max_length=32)
    amplitude: float = Field(default=50.0, ge=0.0, le=1e6)
    period: float = Field(default=4.0, gt=0.0, le=1e4)
    harmonics: int = Field(default=7, ge=1, le=50)


@app.post("/api/calculus/fourier")
def api_fourier(req: FourierRequest):
    try:
        return compute_fourier_load(req.pattern, req.amplitude, req.period, req.harmonics)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


# --- Module 2: Partial Differentiation ---
class PartialRequest(BaseModel):
    expr: str = "x**3 * y + 2*x*y**2"
    x0: float = 1.5
    y0: float = 2.0


@app.post("/api/partial/derivatives")
def api_partial(req: PartialRequest):
    try:
        return compute_partial_derivatives(req.expr, req.x0, req.y0)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


class BeamSensRequest(BaseModel):
    width_mm: float = 300.0
    depth_mm: float = 500.0
    length_m: float = 6.0
    load_kn_m: float = 25.0
    e_gpa: float = 25.0


@app.post("/api/partial/beam-sensitivity")
def api_beam_sensitivity(req: BeamSensRequest):
    try:
        return compute_beam_sensitivity(req.width_mm, req.depth_mm, req.length_m, req.load_kn_m, req.e_gpa)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


# --- Module 3: Applications of Partial Differentiation ---
class JacobianRequest(BaseModel):
    u: str = "x**2 - y**2"
    v: str = "2*x*y"
    x0: float = 2.0
    y0: float = 1.0


@app.post("/api/optimization/jacobian")
def api_jacobian(req: JacobianRequest):
    try:
        return compute_jacobian(req.u, req.v, req.x0, req.y0)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


class ErrorApproxRequest(BaseModel):
    width_mm: float = 300.0
    depth_mm: float = 500.0
    dx_mm: float = 3.0
    dy_mm: float = 5.0


@app.post("/api/optimization/error-approx")
def api_error_approx(req: ErrorApproxRequest):
    try:
        return compute_error_approximation(req.width_mm, req.depth_mm, req.dx_mm, req.dy_mm)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


class BeamOptRequest(BaseModel):
    required_section_modulus_cm3: float = 1200.0
    min_width_mm: float = 150.0
    max_depth_mm: float = 650.0
    aspect_ratio_max: float = 2.5


@app.post("/api/optimization/beam-section")
def api_beam_opt(req: BeamOptRequest):
    try:
        return optimize_beam_section(
            req.required_section_modulus_cm3, req.min_width_mm, req.max_depth_mm, req.aspect_ratio_max
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


# --- Module 4: Matrices & Linear Equations ---
class MatrixRequest(BaseModel):
    matrix: List[List[float]] = Field(..., min_length=1, max_length=25)
    vector_b: Optional[List[float]] = Field(default=None, max_length=25)


@app.post("/api/matrices/analyze")
def api_matrix(req: MatrixRequest):
    try:
        return analyze_matrix(req.matrix, req.vector_b)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        logger.exception("Matrix analysis failed")
        raise HTTPException(status_code=400, detail="Invalid matrix input.")


# --- Module 5: Eigenvalues & Vibration ---
class EigenRequest(BaseModel):
    matrix: List[List[float]] = Field(..., min_length=1, max_length=25)


@app.post("/api/eigen/analyze")
def api_eigen(req: EigenRequest):
    try:
        return analyze_eigen(req.matrix)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        logger.exception("Eigen analysis failed")
        raise HTTPException(status_code=400, detail="Invalid matrix input.")


class VibrationRequest(BaseModel):
    masses_tons: List[float] = Field(..., min_length=1, max_length=25)
    stiffness_kn_m: List[float] = Field(..., min_length=1, max_length=25)


@app.post("/api/eigen/vibration")
def api_vibration(req: VibrationRequest):
    try:
        return analyze_shear_building_vibration(req.masses_tons, req.stiffness_kn_m)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        logger.exception("Vibration analysis failed")
        raise HTTPException(status_code=400, detail="Invalid vibration input.")


# --- Main Feature: 2D Truss Bridge Simulator ---
class TrussNode(BaseModel):
    id: str = Field(..., max_length=32)
    x: float
    y: float
    support: str = Field(default="free", max_length=16)  # free | pin | roller_y | roller_x
    fx: float = 0.0
    fy: float = 0.0


class TrussMember(BaseModel):
    id: str = Field(..., max_length=32)
    start: str = Field(..., max_length=32)
    end: str = Field(..., max_length=32)
    area_cm2: float = Field(default=25.0, gt=0.0, le=1e6)


class TrussSolveRequest(BaseModel):
    nodes: List[TrussNode] = Field(..., min_length=2, max_length=100)
    members: List[TrussMember] = Field(..., min_length=1, max_length=250)
    e_gpa: float = Field(default=200.0, gt=0.0, le=1e5)
    yield_mpa: float = Field(default=250.0, gt=0.0, le=1e5)


@app.post("/api/truss/solve")
def api_truss_solve(req: TrussSolveRequest):
    try:
        return solve_truss_2d(
            [n.model_dump() for n in req.nodes],
            [m.model_dump() for m in req.members],
            req.e_gpa,
            req.yield_mpa,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        logger.exception("Truss solve failed")
        raise HTTPException(status_code=400, detail="Invalid truss model or singular stiffness matrix.")

