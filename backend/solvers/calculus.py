from __future__ import annotations

import math
from typing import Any, Dict, List
import numpy as np
import sympy as sp
from solvers.safe_parse import safe_parse_expr

x = sp.Symbol("x", real=True)


def _safe_parse(expr_str: str) -> sp.Expr:
    return safe_parse_expr(expr_str, {"x": x})


def compute_taylor_series(
    expr_str: str = "sin(x)",
    center: float = 0.0,
    order: int = 5,
    x_min: float = -6.28,
    x_max: float = 6.28,
) -> Dict[str, Any]:
    expr = _safe_parse(expr_str)
    order = max(1, min(int(order), 12))
    series_expr = sp.series(expr, x, center, order + 1).removeO()

    terms: List[Dict[str, Any]] = []
    current = expr
    fact = 1
    for k in range(order + 1):
        if k > 0:
            current = sp.diff(current, x)
            fact *= k
        val_at_c = current.subs(x, center)
        coeff = sp.simplify(val_at_c / fact)
        terms.append(
            {
                "order": k,
                "derivative_latex": sp.latex(current),
                "coefficient": float(sp.N(coeff)),
                "term_str": str(coeff * (x - center) ** k),
            }
        )

    f_num = sp.lambdify(x, expr, modules=["numpy"])
    p_num = sp.lambdify(x, series_expr, modules=["numpy"])
    xs = np.linspace(x_min, x_max, 160)

    def eval_safe(fn, arr):
        res = []
        for v in arr:
            try:
                y = float(fn(v))
                res.append(None if (math.isnan(y) or math.isinf(y) or abs(y) > 1e4) else round(y, 6))
            except Exception:
                res.append(None)
        return res

    return {
        "expression": str(expr),
        "polynomial": str(series_expr),
        "polynomial_latex": sp.latex(series_expr),
        "center": center,
        "order": order,
        "terms": terms,
        "plot": {
            "x": [round(float(v), 4) for v in xs],
            "exact": eval_safe(f_num, xs),
            "approx": eval_safe(p_num, xs),
        },
    }


def compute_mean_value(
    expr_str: str = "x**3 - 3*x + 2",
    a: float = -1.0,
    b: float = 2.0,
) -> Dict[str, Any]:
    expr = _safe_parse(expr_str)
    deriv = sp.diff(expr, x)
    f_num = sp.lambdify(x, expr, modules=["numpy"])
    df_num = sp.lambdify(x, deriv, modules=["numpy"])

    fa = float(f_num(a))
    fb = float(f_num(b))
    secant_slope = (fb - fa) / (b - a) if abs(b - a) > 1e-9 else 0.0
    rolles_applicable = abs(fa - fb) < 1e-3

    # Solve f'(c) = secant_slope numerically across [a, b]
    xs_grid = np.linspace(a, b, 400)
    c_points: List[float] = []
    diffs = [float(df_num(v)) - secant_slope for v in xs_grid]
    for i in range(len(xs_grid) - 1):
        if diffs[i] == 0 or diffs[i] * diffs[i + 1] < 0:
            c_est = float((xs_grid[i] + xs_grid[i + 1]) / 2.0)
            if not c_points or abs(c_est - c_points[-1]) > 0.05:
                c_points.append(round(c_est, 4))

    xs_plot = np.linspace(a - 0.5, b + 0.5, 140)
    ys_plot = [round(float(f_num(v)), 5) for v in xs_plot]
    secant_y = [round(fa + secant_slope * (float(v) - a), 5) for v in xs_plot]

    tangent_lines = []
    for c in c_points[:3]:
        fc = float(f_num(c))
        tangent_lines.append(
            {
                "c": c,
                "fc": round(fc, 5),
                "y": [round(fc + secant_slope * (float(v) - c), 5) for v in xs_plot],
            }
        )

    return {
        "expression": str(expr),
        "derivative": str(deriv),
        "a": a,
        "b": b,
        "fa": round(fa, 5),
        "fb": round(fb, 5),
        "secant_slope": round(secant_slope, 5),
        "rolles_applicable": rolles_applicable,
        "c_points": c_points,
        "plot": {
            "x": [round(float(v), 4) for v in xs_plot],
            "fx": ys_plot,
            "secant": secant_y,
            "tangents": tangent_lines,
        },
    }


def compute_lhospital(
    numerator_str: str = "sin(x) - x",
    denominator_str: str = "x**3",
    point: float = 0.0,
) -> Dict[str, Any]:
    num = _safe_parse(numerator_str)
    den = _safe_parse(denominator_str)

    steps: List[Dict[str, Any]] = []
    curr_num = num
    curr_den = den

    for step_idx in range(6):
        n_val = sp.N(curr_num.subs(x, point))
        d_val = sp.N(curr_den.subs(x, point))
        n_float = complex(n_val).real if abs(complex(n_val).imag) < 1e-9 else None
        d_float = complex(d_val).real if abs(complex(d_val).imag) < 1e-9 else None

        is_zero_zero = n_float is not None and d_float is not None and abs(n_float) < 1e-8 and abs(d_float) < 1e-8
        steps.append(
            {
                "step": step_idx,
                "numerator": str(curr_num),
                "denominator": str(curr_den),
                "num_at_point": round(n_float, 6) if n_float is not None else str(n_val),
                "den_at_point": round(d_float, 6) if d_float is not None else str(d_val),
                "indeterminate": "0/0" if is_zero_zero else None,
            }
        )
        if not is_zero_zero:
            break
        curr_num = sp.diff(curr_num, x)
        curr_den = sp.diff(curr_den, x)

    limit_val = sp.limit(num / den, x, point)
    return {
        "numerator": str(num),
        "denominator": str(den),
        "point": point,
        "limit": str(limit_val),
        "limit_numeric": float(sp.N(limit_val)) if limit_val.is_real and limit_val.is_finite else None,
        "steps": steps,
    }


def compute_fourier_load(
    pattern: str = "square",
    amplitude: float = 50.0,
    period: float = 4.0,
    harmonics: int = 7,
) -> Dict[str, Any]:
    """Harmonic analysis of periodic civil engineering loads (kN/m)."""
    harmonics = max(1, min(int(harmonics), 25))
    t = np.linspace(0, 2 * period, 320)
    omega0 = 2.0 * math.pi / period

    if pattern == "square":
        # Pulsating bridge traffic load (0 to A, or -A to A centered)
        exact = np.where((t % period) < (period / 2.0), amplitude, -amplitude)
    elif pattern == "sawtooth":
        # Sawtooth crane/ratchet load
        exact = amplitude * (2.0 * ((t % period) / period) - 1.0)
    elif pattern == "triangular":
        # Triangular cyclic load
        phase = (t % period) / period
        exact = amplitude * (1.0 - 4.0 * np.abs(phase - 0.5))
    else:
        # Half-wave rectified pedestrian/seismic pulse
        exact = np.maximum(0.0, amplitude * np.sin(omega0 * t))

    # Numerical Fourier coefficients on [0, T]
    t_int = np.linspace(0, period, 1000, endpoint=False)
    if pattern == "square":
        f_int = np.where(t_int < period / 2.0, amplitude, -amplitude)
    elif pattern == "sawtooth":
        f_int = amplitude * (2.0 * (t_int / period) - 1.0)
    elif pattern == "triangular":
        f_int = amplitude * (1.0 - 4.0 * np.abs(t_int / period - 0.5))
    else:
        f_int = np.maximum(0.0, amplitude * np.sin(omega0 * t_int))

    a0 = float((2.0 / period) * np.trapezoid(f_int, t_int))
    approx = np.full_like(t, a0 / 2.0)
    harmonic_spectrum: List[Dict[str, float]] = []

    for n in range(1, harmonics + 1):
        an = float((2.0 / period) * np.trapezoid(f_int * np.cos(n * omega0 * t_int), t_int))
        bn = float((2.0 / period) * np.trapezoid(f_int * np.sin(n * omega0 * t_int), t_int))
        approx += an * np.cos(n * omega0 * t) + bn * np.sin(n * omega0 * t)
        mag = math.hypot(an, bn)
        harmonic_spectrum.append(
            {
                "n": n,
                "freq_hz": round(n / period, 4),
                "an": round(an, 4),
                "bn": round(bn, 4),
                "magnitude": round(mag, 4),
            }
        )

    rms_error = float(np.sqrt(np.mean((exact - approx) ** 2)))
    return {
        "pattern": pattern,
        "amplitude_kn": amplitude,
        "period_s": period,
        "harmonics": harmonics,
        "a0": round(a0, 4),
        "rms_error": round(rms_error, 4),
        "spectrum": harmonic_spectrum,
        "plot": {
            "t": [round(float(v), 4) for v in t],
            "exact": [round(float(v), 4) for v in exact],
            "approx": [round(float(v), 4) for v in approx],
        },
    }

