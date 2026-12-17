from __future__ import annotations

from typing import Any, Dict, List
import numpy as np
import sympy as sp
from solvers.safe_parse import safe_parse_expr

x, y, t = sp.symbols("x y t", real=True)


def _parse_xy(expr_str: str) -> sp.Expr:
    return safe_parse_expr(expr_str, {"x": x, "y": y})


def compute_partial_derivatives(
    expr_str: str = "x**3 * y + 2*x*y**2",
    x0: float = 1.5,
    y0: float = 2.0,
) -> Dict[str, Any]:
    expr = _parse_xy(expr_str)
    fx = sp.diff(expr, x)
    fy = sp.diff(expr, y)
    fxx = sp.diff(fx, x)
    fyy = sp.diff(fy, y)
    fxy = sp.diff(fx, y)

    subs = {x: x0, y: y0}
    val = float(sp.N(expr.subs(subs)))
    vx = float(sp.N(fx.subs(subs)))
    vy = float(sp.N(fy.subs(subs)))
    vxx = float(sp.N(fxx.subs(subs)))
    vyy = float(sp.N(fyy.subs(subs)))
    vxy = float(sp.N(fxy.subs(subs)))

    # Euler's theorem check: x*fx + y*fy vs n*f
    euler_lhs = sp.simplify(x * fx + y * fy)
    euler_lhs_val = x0 * vx + y0 * vy
    degree = None
    if abs(val) > 1e-9:
        ratio = euler_lhs_val / val
        if abs(ratio - round(ratio)) < 1e-4:
            degree = int(round(ratio))

    # 3D surface grid
    f_num = sp.lambdify((x, y), expr, modules=["numpy"])
    grid_x = np.linspace(x0 - 2.0, x0 + 2.0, 24)
    grid_y = np.linspace(y0 - 2.0, y0 + 2.0, 24)
    X, Y = np.meshgrid(grid_x, grid_y)
    Z = np.nan_to_num(f_num(X, Y), nan=0.0, posinf=0.0, neginf=0.0)

    return {
        "expression": str(expr),
        "point": {"x": x0, "y": y0},
        "value": round(val, 5),
        "fx": str(fx),
        "fy": str(fy),
        "fxx": str(fxx),
        "fyy": str(fyy),
        "fxy": str(fxy),
        "values_at_point": {
            "fx": round(vx, 5),
            "fy": round(vy, 5),
            "fxx": round(vxx, 5),
            "fyy": round(vyy, 5),
            "fxy": round(vxy, 5),
        },
        "euler": {
            "lhs_expr": str(euler_lhs),
            "lhs_val": round(euler_lhs_val, 5),
            "is_homogeneous": degree is not None,
            "degree": degree,
        },
        "surface": {
            "x": [round(float(v), 3) for v in grid_x],
            "y": [round(float(v), 3) for v in grid_y],
            "z": [[round(float(Z[i, j]), 4) for j in range(len(grid_x))] for i in range(len(grid_y))],
        },
    }


def compute_beam_sensitivity(
    width_mm: float = 300.0,
    depth_mm: float = 500.0,
    length_m: float = 6.0,
    load_kn_m: float = 25.0,
    e_gpa: float = 25.0,
) -> Dict[str, Any]:
    """
    Civil Engineering Application:
    Simply supported rectangular beam under UDL w:
      Moment of inertia I(b, d) = b * d^3 / 12
      Max bending stress sigma(b, d) = (M * d/2) / I = 6*M / (b * d^2)
      Max deflection delta(b, d, E) = (5 * w * L^4) / (384 * E * I)
    Computes partial derivatives d(delta)/db, d(delta)/dd, d(delta)/dE and sensitivity surface.
    """
    b = width_mm / 1000.0  # m
    d = depth_mm / 1000.0  # m
    L = length_m
    w = load_kn_m * 1000.0  # N/m
    E = e_gpa * 1e9  # Pa

    I = (b * d**3) / 12.0
    M = (w * L**2) / 8.0
    sigma_mpa = (6.0 * M / (b * d**2)) / 1e6
    delta_mm = ((5.0 * w * L**4) / (384.0 * E * I)) * 1000.0

    # Partial derivatives of delta (mm) with respect to b (mm), d (mm), E (GPa)
    d_delta_db = -delta_mm / width_mm
    d_delta_dd = -3.0 * delta_mm / depth_mm
    d_delta_dE = -delta_mm / e_gpa

    # Normalized elasticity (% change in deflection per 1% increase in parameter)
    b_vals = np.linspace(150, 600, 18)
    d_vals = np.linspace(250, 900, 18)
    B, D = np.meshgrid(b_vals / 1000.0, d_vals / 1000.0)
    I_grid = (B * D**3) / 12.0
    delta_grid = ((5.0 * w * L**4) / (384.0 * E * I_grid)) * 1000.0

    return {
        "inputs": {
            "width_mm": width_mm,
            "depth_mm": depth_mm,
            "length_m": length_m,
            "load_kn_m": load_kn_m,
            "e_gpa": e_gpa,
        },
        "results": {
            "moment_of_inertia_cm4": round(I * 1e8, 2),
            "max_moment_knm": round(M / 1000.0, 2),
            "max_bending_stress_mpa": round(sigma_mpa, 3),
            "max_deflection_mm": round(delta_mm, 3),
        },
        "partials": {
            "d_delta_db_mm_per_mm": round(d_delta_db, 5),
            "d_delta_dd_mm_per_mm": round(d_delta_dd, 5),
            "d_delta_dE_mm_per_gpa": round(d_delta_dE, 5),
            "elasticity_b": -1.0,
            "elasticity_d": -3.0,
            "elasticity_E": -1.0,
        },
        "surface": {
            "b_mm": [round(float(v), 1) for v in b_vals],
            "d_mm": [round(float(v), 1) for v in d_vals],
            "deflection_mm": [[round(float(delta_grid[i, j]), 2) for j in range(len(b_vals))] for i in range(len(d_vals))],
        },
    }

