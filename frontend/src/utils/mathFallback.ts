import { TrussMember, TrussNode, TrussSolveResponse } from '../types';

function gaussianSolve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[maxRow][col])) maxRow = r;
    }
    [M[col], M[maxRow]] = [M[maxRow], M[col]];
    const pivot = M[col][col];
    if (Math.abs(pivot) < 1e-10) {
      throw new Error('Structure is unstable or mechanism detected (singular stiffness matrix).');
    }
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) sum -= M[i][j] * x[j];
    x[i] = sum / M[i][i];
  }
  return x;
}

export function solveTrussClientFallback(
  nodes: TrussNode[],
  members: TrussMember[],
  eGpa: number,
  yieldMpa: number
): TrussSolveResponse {
  const nNodes = nodes.length;
  if (nNodes < 2 || members.length < 1) {
    throw new Error('Truss requires at least 2 nodes and 1 member.');
  }
  const nodeIndex = new Map(nodes.map((n, idx) => [n.id, idx]));
  const ndof = 2 * nNodes;
  const K: number[][] = Array.from({ length: ndof }, () => new Array(ndof).fill(0));
  const F = new Array(ndof).fill(0);
  const E = eGpa * 1e9;

  const memberCalcs = members.map((m) => {
    const i = nodeIndex.get(m.start)!;
    const j = nodeIndex.get(m.end)!;
    const dx = nodes[j].x - nodes[i].x;
    const dy = nodes[j].y - nodes[i].y;
    const L = Math.hypot(dx, dy);
    if (L < 1e-6) throw new Error(`Member ${m.id} has zero length.`);
    const c = dx / L;
    const s = dy / L;
    const A = m.area_cm2 * 1e-4;
    const kAx = (E * A) / L;
    const kLoc = [
      [c * c, c * s, -c * c, -c * s],
      [c * s, s * s, -c * s, -s * s],
      [-c * c, -c * s, c * c, c * s],
      [-c * s, -s * s, c * s, s * s],
    ];
    const dofs = [2 * i, 2 * i + 1, 2 * j, 2 * j + 1];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        K[dofs[r]][dofs[col]] += kAx * kLoc[r][col];
      }
    }
    return { id: m.id, start: m.start, end: m.end, L, c, s, area_cm2: m.area_cm2, kAx };
  });

  const fixedSet = new Set<number>();
  nodes.forEach((n, idx) => {
    F[2 * idx] = n.fx * 1000;
    F[2 * idx + 1] = n.fy * 1000;
    if (n.support === 'pin') {
      fixedSet.add(2 * idx);
      fixedSet.add(2 * idx + 1);
    } else if (n.support === 'roller_y') {
      fixedSet.add(2 * idx + 1);
    } else if (n.support === 'roller_x') {
      fixedSet.add(2 * idx);
    }
  });

  const freeDofs: number[] = [];
  for (let d = 0; d < ndof; d++) if (!fixedSet.has(d)) freeDofs.push(d);
  if (!freeDofs.length) throw new Error('No free degrees of freedom.');

  const Kff = freeDofs.map((r) => freeDofs.map((c) => K[r][c]));
  const Ff = freeDofs.map((r) => F[r]);
  const uf = gaussianSolve(Kff, Ff);

  const u = new Array(ndof).fill(0);
  freeDofs.forEach((d, idx) => {
    u[d] = uf[idx];
  });

  const R = K.map((row, r) => row.reduce((acc, v, c) => acc + v * u[c], 0) - F[r]);

  let maxDispMm = 0;
  const nodeResults = nodes.map((n, idx) => {
    const uxMm = u[2 * idx] * 1000;
    const uyMm = u[2 * idx + 1] * 1000;
    maxDispMm = Math.max(maxDispMm, Math.hypot(uxMm, uyMm));
    return {
      id: n.id,
      ux_mm: Number(uxMm.toFixed(4)),
      uy_mm: Number(uyMm.toFixed(4)),
      rx_kn: fixedSet.has(2 * idx) ? Number((R[2 * idx] / 1000).toFixed(3)) : 0,
      ry_kn: fixedSet.has(2 * idx + 1) ? Number((R[2 * idx + 1] / 1000).toFixed(3)) : 0,
    };
  });

  let maxStressMpa = 0;
  const memberResults = memberCalcs.map((mc) => {
    const i = nodeIndex.get(mc.start)!;
    const j = nodeIndex.get(mc.end)!;
    const du = (u[2 * j] - u[2 * i]) * mc.c + (u[2 * j + 1] - u[2 * i + 1]) * mc.s;
    const forceN = mc.kAx * du;
    const forceKn = forceN / 1000;
    const stressMpa = forceN / (mc.area_cm2 * 1e-4) / 1e6;
    maxStressMpa = Math.max(maxStressMpa, Math.abs(stressMpa));
    const state: 'tension' | 'compression' | 'zero' =
      forceKn > 1e-3 ? 'tension' : forceKn < -1e-3 ? 'compression' : 'zero';
    return {
      id: mc.id,
      start: mc.start,
      end: mc.end,
      length_m: Number(mc.L.toFixed(4)),
      cos: Number(mc.c.toFixed(4)),
      sin: Number(mc.s.toFixed(4)),
      area_cm2: mc.area_cm2,
      k_axial_kn_m: Number((mc.kAx / 1000).toFixed(2)),
      force_kn: Number(forceKn.toFixed(3)),
      stress_mpa: Number(stressMpa.toFixed(3)),
      utilization: Number((Math.abs(stressMpa) / yieldMpa).toFixed(3)),
      state,
    };
  });

  return {
    nodes: nodeResults,
    members: memberResults,
    max_displacement_mm: Number(maxDispMm.toFixed(4)),
    max_stress_mpa: Number(maxStressMpa.toFixed(3)),
    safety_factor: maxStressMpa > 1e-4 ? Number((yieldMpa / maxStressMpa).toFixed(2)) : 99.9,
    condition_number: 1.0,
    stiffness_matrix_mn_m: K.map((row) => row.map((v) => Number((v / 1e6).toFixed(3)))),
    load_vector_kn: F.map((v) => Number((v / 1000).toFixed(3))),
    displacement_vector_mm: u.map((v) => Number((v * 1000).toFixed(4))),
  };
}

