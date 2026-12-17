from __future__ import annotations

import math
from typing import Any, Dict, List
import numpy as np


def analyze_eigen(matrix: List[List[float]]) -> Dict[str, Any]:
    A = np.array(matrix, dtype=float)
    n = A.shape[0]
    vals, vecs = np.linalg.eig(A)

    # Sort descending by real part
    idx = np.argsort(-np.real(vals))
    vals = vals[idx]
    vecs = vecs[:, idx]

    # Characteristic polynomial coefficients: det(lambda*I - A) = 0
    poly_coeffs = np.poly(A)  # highest power first
    terms = []
    for power_idx, c in enumerate(poly_coeffs):
        deg = n - power_idx
        c_round = round(float(c), 4)
        if abs(c_round) < 1e-8 and deg < n:
            continue
        if deg == 0:
            terms.append(f"{c_round:+g}")
        elif deg == 1:
            terms.append(f"{c_round:+g}λ")
        else:
            terms.append(f"{c_round:+g}λ^{deg}")
    char_eq = " ".join(terms).lstrip("+") + " = 0"

    # Cayley-Hamilton check: p(A) should be ~0 matrix
    p_A = np.zeros_like(A)
    for power_idx, c in enumerate(poly_coeffs):
        deg = n - power_idx
        p_A += c * np.linalg.matrix_power(A, deg)
    cayley_residual = float(np.max(np.abs(p_A)))

    # Diagonalization P^-1 * A * P = D (if P is invertible)
    P = np.real(vecs)
    is_diagonalizable = np.all(np.abs(np.imag(vals)) < 1e-7) and abs(np.linalg.det(P)) > 1e-7
    D_matrix = None
    if is_diagonalizable:
        D = np.linalg.inv(P) @ A @ P
        D_matrix = [[round(float(v), 4) for v in row] for row in D]

    eigen_list = []
    for i in range(n):
        lam = vals[i]
        v = vecs[:, i]
        eigen_list.append(
            {
                "eigenvalue": round(float(np.real(lam)), 5)
                if abs(np.imag(lam)) < 1e-7
                else f"{round(float(np.real(lam)), 4)} {round(float(np.imag(lam)), 4):+g}j",
                "eigenvector": [round(float(np.real(c)), 5) for c in v],
            }
        )

    return {
        "n": n,
        "characteristic_equation": char_eq,
        "eigenpairs": eigen_list,
        "cayley_hamilton_residual": round(cayley_residual, 8),
        "cayley_hamilton_verified": cayley_residual < 1e-5,
        "diagonalizable": bool(is_diagonalizable),
        "P_matrix": [[round(float(v), 4) for v in row] for row in P],
        "D_matrix": D_matrix,
    }


def analyze_shear_building_vibration(
    masses_tons: List[float],
    stiffness_kn_m: List[float],
) -> Dict[str, Any]:
    """
    Civil Engineering Application:
    Multi-story shear building vibration analysis: [K]{phi} = omega^2 [M]{phi}
    """
    n = len(masses_tons)
    M = np.diag([m * 1000.0 for m in masses_tons])  # kg
    K = np.zeros((n, n), dtype=float)
    k_si = [k * 1000.0 for k in stiffness_kn_m]  # N/m

    for i in range(n):
        K[i, i] += k_si[i]
        if i < n - 1:
            K[i, i] += k_si[i + 1]
            K[i, i + 1] -= k_si[i + 1]
            K[i + 1, i] -= k_si[i + 1]

    # Generalized eigenvalue problem: M^-1 K phi = omega^2 phi
    M_inv_K = np.linalg.inv(M) @ K
    vals, vecs = np.linalg.eig(M_inv_K)
    vals = np.real(vals)
    vecs = np.real(vecs)
    order = np.argsort(vals)
    vals = vals[order]
    vecs = vecs[:, order]

    modes = []
    for i in range(n):
        omega = math.sqrt(max(float(vals[i]), 0.0))
        freq_hz = omega / (2.0 * math.pi)
        period_s = (1.0 / freq_hz) if freq_hz > 1e-6 else 0.0
        mode_shape = vecs[:, i]
        max_abs = np.max(np.abs(mode_shape)) or 1.0
        norm_shape = [round(float(v / max_abs), 4) for v in mode_shape]
        modes.append(
            {
                "mode": i + 1,
                "omega_rad_s": round(omega, 3),
                "freq_hz": round(freq_hz, 3),
                "period_s": round(period_s, 3),
                "shape": norm_shape,
            }
        )

    return {
        "mass_matrix_tons": [[round(float(M[i, j] / 1000.0), 2) for j in range(n)] for i in range(n)],
        "stiffness_matrix_kn_m": [[round(float(K[i, j] / 1000.0), 2) for j in range(n)] for i in range(n)],
        "modes": modes,
    }

