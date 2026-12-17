from __future__ import annotations

import math
from typing import Any, Dict, List
import numpy as np
import sympy as sp
from solvers.safe_parse import safe_parse_expr

x, y = sp.symbols("x y", real=True)


def _parse_xy(expr_str: str) -> sp.Expr:
    return safe_parse_expr(expr_str, {"x": x, "y": y})


def compute_jacobian(
    u_str: str = "x**2 - y**2",
    v_str: str = "2*x*y",
    x0: float = 2.0,
    y0: float = 1.0,
) -> Dict[str, Any]:
    u = _parse_xy(u_str)
    v = _parse_xy(v_str)
    J = sp.Matrix([[sp.diff(u, x), sp.diff(u, y)], [sp.diff(v, x), sp.diff(v, y)]])
    det_expr = sp.simplify(J.det())
    subs = {x: x0, y: y0}
    J_num = [[float(sp.N(J[i, j].subs(subs))) for j in range(2)] for i in range(2)]
    det_val = float(sp.N(det_expr.subs(subs)))

    return {
        "u": str(u),
        "v": str(v),
        "jacobian_symbolic": [[str(J[i, j]) for j in range(2)] for i in range(2)],
        "jacobian_numeric": [[round(val, 5) for val in row] for row in J_num],
        "determinant_symbolic": str(det_expr),
        "determinant_numeric": round(det_val, 5),
        "invertible": abs(det_val) > 1e-8,
    }


def compute_error_approximation(
    width_mm: float = 300.0,
    depth_mm: float = 500.0,
    dx_mm: float = 3.0,
    dy_mm: float = 5.0,
) -> Dict[str, Any]:
    """
    Total differential error approximation for Section Modulus Z = b * d^2 / 6
    and Moment of Inertia I = b * d^3 / 12.
    """
    b, d = width_mm, depth_mm
    I0 = (b * d**3) / 12.0
    Z0 = (b * d**2) / 6.0

    # dI = (d^3/12)*db + (b*d^2/4)*dd
    dI = (d**3 / 12.0) * dx_mm + (b * d**2 / 4.0) * dy_mm
    dZ = (d**2 / 6.0) * dx_mm + (b * d / 3.0) * dy_mm

    rel_err_b = (dx_mm / b) * 100.0
    rel_err_d = (dy_mm / d) * 100.0
    rel_err_I = rel_err_b + 3.0 * rel_err_d
    rel_err_Z = rel_err_b + 2.0 * rel_err_d

    I_exact_perturbed = ((b + dx_mm) * (d + dy_mm) ** 3) / 12.0
    return {
        "I0_mm4": round(I0, 1),
        "Z0_mm3": round(Z0, 1),
        "linear_dI_mm4": round(dI, 1),
        "exact_dI_mm4": round(I_exact_perturbed - I0, 1),
        "linear_dZ_mm3": round(dZ, 1),
        "rel_error_b_pct": round(rel_err_b, 3),
        "rel_error_d_pct": round(rel_err_d, 3),
        "rel_error_I_pct": round(rel_err_I, 3),
        "rel_error_Z_pct": round(rel_err_Z, 3),
    }


def optimize_beam_section(
    required_section_modulus_cm3: float = 1200.0,
    min_width_mm: float = 150.0,
    max_depth_mm: float = 650.0,
    aspect_ratio_max: float = 2.5,
) -> Dict[str, Any]:
    """
    Lagrange / Constrained Optimization of Rectangular Beam Cross-Section:
    Minimize cross-sectional Area A(b, d) = b * d (material cost/weight)
    Subject to:
      Section modulus Z = b * d^2 / 6 >= Z_req
      b >= b_min
      d <= d_max
      d / b <= aspect_ratio_max
    Analytical optimum: push d as large as permitted by d_max and aspect ratio!
    """
    Z_req_mm3 = required_section_modulus_cm3 * 1000.0

    # Sweep depth d from 200 mm to max_depth_mm to generate the trade-off curve
    depths = np.linspace(200.0, max(max_depth_mm, 250.0), 40)
    curve: List[Dict[str, float]] = []
    best_area = float("inf")
    best_b = min_width_mm
    best_d = max_depth_mm

    for d_val in depths:
        b_needed = (6.0 * Z_req_mm3) / (d_val**2)
        b_feasible = max(min_width_mm, b_needed, d_val / aspect_ratio_max)
        area_cm2 = (b_feasible * d_val) / 100.0
        z_actual_cm3 = (b_feasible * d_val**2) / 6000.0
        feasible = d_val <= max_depth_mm + 1e-6 and z_actual_cm3 >= required_section_modulus_cm3 - 1e-3
        if feasible and area_cm2 < best_area:
            best_area = area_cm2
            best_b = b_feasible
            best_d = d_val
        curve.append(
            {
                "depth_mm": round(float(d_val), 1),
                "width_mm": round(float(b_feasible), 1),
                "area_cm2": round(float(area_cm2), 2),
                "z_cm3": round(float(z_actual_cm3), 1),
            }
        )

    # Lagrange multiplier interpretation: lambda = dA / dZ at optimum
    # Since A = 6*Z / d^2 * d = 6*Z / d -> lambda = 6 / d_opt (in mm^-1)
    lam = 6.0 / best_d
    return {
        "optimal": {
            "width_mm": round(float(best_b), 2),
            "depth_mm": round(float(best_d), 2),
            "area_cm2": round(float(best_area), 2),
            "section_modulus_cm3": round(float((best_b * best_d**2) / 6000.0), 2),
            "lagrange_multiplier_mm2_per_mm3": round(float(lam), 6),
        },
        "curve": curve,
    }

