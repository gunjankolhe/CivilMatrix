from __future__ import annotations

import math
from typing import Any, Dict, List
import numpy as np


def solve_truss_2d(
    nodes: List[Dict[str, Any]],
    members: List[Dict[str, Any]],
    e_gpa: float = 200.0,
    yield_mpa: float = 250.0,
) -> Dict[str, Any]:
    """
    2D Direct Stiffness Method Truss Solver: [K]{u} = {F}
    Units:
      - Coordinates (x, y) in meters (m)
      - Cross-sectional area A in cm^2 (converted to m^2 via * 1e-4)
      - Young's modulus E in GPa (converted to N/m^2 via * 1e9)
      - Loads Fx, Fy in kN (converted to N via * 1e3)
    """
    n_nodes = len(nodes)
    if n_nodes < 2 or len(members) < 1:
        raise ValueError("Truss must have at least 2 nodes and 1 member.")

    node_index = {n["id"]: idx for idx, n in enumerate(nodes)}
    ndof = 2 * n_nodes
    K = np.zeros((ndof, ndof), dtype=float)
    F = np.zeros(ndof, dtype=float)

    E_pa = e_gpa * 1e9
    member_calcs: List[Dict[str, Any]] = []

    for m in members:
        i = node_index[m["start"]]
        j = node_index[m["end"]]
        ni, nj = nodes[i], nodes[j]
        dx = float(nj["x"]) - float(ni["x"])
        dy = float(nj["y"]) - float(ni["y"])
        L = math.hypot(dx, dy)
        if L < 1e-6:
            raise ValueError(f"Member {m['id']} has zero length.")

        c = dx / L
        s = dy / L
        A_m2 = float(m.get("area_cm2", 25.0)) * 1e-4
        k_axial = (E_pa * A_m2) / L

        k_local = k_axial * np.array(
            [
                [c * c, c * s, -c * c, -c * s],
                [c * s, s * s, -c * s, -s * s],
                [-c * c, -c * s, c * c, c * s],
                [-c * s, -s * s, c * s, s * s],
            ],
            dtype=float,
        )

        dofs = [2 * i, 2 * i + 1, 2 * j, 2 * j + 1]
        for r_l, r_g in enumerate(dofs):
            for c_l, c_g in enumerate(dofs):
                K[r_g, c_g] += k_local[r_l, c_l]

        member_calcs.append(
            {
                "id": m["id"],
                "start": m["start"],
                "end": m["end"],
                "length_m": round(L, 4),
                "cos": round(c, 4),
                "sin": round(s, 4),
                "area_cm2": float(m.get("area_cm2", 25.0)),
                "k_axial_kn_m": round(k_axial / 1000.0, 2),
                "dofs": dofs,
            }
        )

    fixed_dofs: List[int] = []
    for idx, n in enumerate(nodes):
        F[2 * idx] = float(n.get("fx", 0.0)) * 1000.0
        F[2 * idx + 1] = float(n.get("fy", 0.0)) * 1000.0
        sup = n.get("support", "free")
        if sup == "pin":
            fixed_dofs.extend([2 * idx, 2 * idx + 1])
        elif sup == "roller_y":
            fixed_dofs.append(2 * idx + 1)
        elif sup == "roller_x":
            fixed_dofs.append(2 * idx)

    free_dofs = [d for d in range(ndof) if d not in fixed_dofs]
    if not free_dofs:
        raise ValueError("No free degrees of freedom.")

    K_ff = K[np.ix_(free_dofs, free_dofs)]
    F_f = F[free_dofs]

    cond = float(np.linalg.cond(K_ff))
    if cond > 1e12:
        raise ValueError("Structure is unstable or mechanism detected (stiffness matrix is singular).")

    u_f = np.linalg.solve(K_ff, F_f)
    u = np.zeros(ndof, dtype=float)
    for idx_f, dof in enumerate(free_dofs):
        u[dof] = u_f[idx_f]

    # Reactions: R = K*u - F
    R = K @ u - F

    node_results = []
    max_disp_mm = 0.0
    for idx, n in enumerate(nodes):
        ux_mm = float(u[2 * idx] * 1000.0)
        uy_mm = float(u[2 * idx + 1] * 1000.0)
        disp_mm = math.hypot(ux_mm, uy_mm)
        max_disp_mm = max(max_disp_mm, disp_mm)
        node_results.append(
            {
                "id": n["id"],
                "ux_mm": round(ux_mm, 4),
                "uy_mm": round(uy_mm, 4),
                "rx_kn": round(float(R[2 * idx] / 1000.0), 3) if (2 * idx) in fixed_dofs else 0.0,
                "ry_kn": round(float(R[2 * idx + 1] / 1000.0), 3) if (2 * idx + 1) in fixed_dofs else 0.0,
            }
        )

    member_results = []
    max_stress_mpa = 0.0
    for mc in member_calcs:
        i = node_index[mc["start"]]
        j = node_index[mc["end"]]
        c, s = mc["cos"], mc["sin"]
        L = mc["length_m"]
        du = (u[2 * j] - u[2 * i]) * c + (u[2 * j + 1] - u[2 * i + 1]) * s
        force_n = (E_pa * (mc["area_cm2"] * 1e-4) / L) * du
        force_kn = force_n / 1000.0
        stress_mpa = force_n / (mc["area_cm2"] * 1e-4) / 1e6
        max_stress_mpa = max(max_stress_mpa, abs(stress_mpa))
        state = "zero"
        if force_kn > 1e-3:
            state = "tension"
        elif force_kn < -1e-3:
            state = "compression"

        member_results.append(
            {
                **mc,
                "force_kn": round(float(force_kn), 3),
                "stress_mpa": round(float(stress_mpa), 3),
                "utilization": round(abs(float(stress_mpa)) / yield_mpa, 3),
                "state": state,
            }
        )

    # Return reduced/full stiffness matrix in MN/m for readability
    K_mn_m = [[round(float(K[r, c_i] / 1e6), 3) for c_i in range(ndof)] for r in range(ndof)]

    return {
        "nodes": node_results,
        "members": member_results,
        "max_displacement_mm": round(max_disp_mm, 4),
        "max_stress_mpa": round(max_stress_mpa, 3),
        "safety_factor": round(yield_mpa / max_stress_mpa, 2) if max_stress_mpa > 1e-4 else 99.9,
        "condition_number": round(cond, 2),
        "stiffness_matrix_mn_m": K_mn_m,
        "load_vector_kn": [round(float(v / 1000.0), 3) for v in F],
        "displacement_vector_mm": [round(float(v * 1000.0), 4) for v in u],
    }

