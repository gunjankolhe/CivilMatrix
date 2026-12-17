from __future__ import annotations

from typing import Any, Dict, List
import numpy as np


def analyze_matrix(matrix: List[List[float]], vector_b: List[float] | None = None) -> Dict[str, Any]:
    A = np.array(matrix, dtype=float)
    rows, cols = A.shape
    rank = int(np.linalg.matrix_rank(A))
    det = float(np.linalg.det(A)) if rows == cols else None
    trace = float(np.trace(A)) if rows == cols else None

    inv = None
    if rows == cols and det is not None and abs(det) > 1e-9:
        inv = [[round(float(v), 5) for v in row] for row in np.linalg.inv(A)]

    # Gaussian elimination steps on [A | b] or A
    if vector_b is not None and len(vector_b) == rows:
        aug = np.hstack([A, np.array(vector_b, dtype=float).reshape(-1, 1)])
    else:
        aug = A.copy()

    steps: List[Dict[str, Any]] = [
        {"description": "Initial Matrix", "matrix": [[round(float(v), 4) for v in r] for r in aug]}
    ]
    r_idx = 0
    for c_idx in range(min(rows, cols)):
        if r_idx >= rows:
            break
        pivot_row = r_idx + int(np.argmax(np.abs(aug[r_idx:, c_idx])))
        if abs(aug[pivot_row, c_idx]) < 1e-10:
            continue
        if pivot_row != r_idx:
            aug[[r_idx, pivot_row]] = aug[[pivot_row, r_idx]]
            steps.append(
                {
                    "description": f"Swap R{r_idx+1} <-> R{pivot_row+1}",
                    "matrix": [[round(float(v), 4) for v in r] for r in aug],
                }
            )
        pivot = aug[r_idx, c_idx]
        if abs(pivot - 1.0) > 1e-8:
            aug[r_idx] = aug[r_idx] / pivot
            steps.append(
                {
                    "description": f"Normalize R{r_idx+1} /= {round(float(pivot), 4)}",
                    "matrix": [[round(float(v), 4) for v in r] for r in aug],
                }
            )
        for i in range(rows):
            if i != r_idx and abs(aug[i, c_idx]) > 1e-10:
                factor = aug[i, c_idx]
                aug[i] = aug[i] - factor * aug[r_idx]
                steps.append(
                    {
                        "description": f"R{i+1} = R{i+1} - ({round(float(factor), 4)}) * R{r_idx+1}",
                        "matrix": [[round(float(v), 4) for v in r] for r in aug],
                    }
                )
        r_idx += 1

    solution = None
    if vector_b is not None and rows == cols and det is not None and abs(det) > 1e-9:
        sol = np.linalg.solve(A, np.array(vector_b, dtype=float))
        solution = [round(float(v), 6) for v in sol]

    return {
        "shape": [rows, cols],
        "rank": rank,
        "determinant": round(det, 6) if det is not None else None,
        "trace": round(trace, 6) if trace is not None else None,
        "inverse": inv,
        "rref": [[round(float(v), 4) for v in r] for r in aug],
        "steps": steps[:24],
        "solution": solution,
    }

