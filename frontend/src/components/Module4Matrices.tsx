import React, { useEffect, useState } from 'react';
import { postApi } from '../utils/api';

const DEFAULT_MATRIX = [
  [12, -4, 0],
  [-4, 16, -6],
  [0, -6, 10],
];
const DEFAULT_B = [0, 50, 30];

export const Module4Matrices: React.FC = () => {
  const [matrix, setMatrix] = useState<number[][]>(DEFAULT_MATRIX);
  const [vecB, setVecB] = useState<number[]>(DEFAULT_B);
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setErr(null);
    postApi('/matrices/analyze', { matrix, vector_b: vecB })
      .then(setResult)
      .catch((e) => setErr(e.message));
  }, [matrix, vecB]);

  const updateCell = (r: number, c: number, val: number) => {
    setMatrix((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? val : v)) : row)));
  };

  const updateB = (r: number, val: number) => {
    setVecB((prev) => prev.map((v, ri) => (ri === r ? val : v)));
  };

  // Linear transformation preview of 2x2 submatrix on unit square
  const a11 = matrix[0][0];
  const a12 = matrix[0][1];
  const a21 = matrix[1][0];
  const a22 = matrix[1][1];
  const scale = 10;
  const cx = 130;
  const cy = 110;
  const pts = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([x, y]) => {
    const tx = a11 * x + a12 * y;
    const ty = a21 * x + a22 * y;
    return `${cx + tx * scale},${cy - ty * scale}`;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="font-display" style={{ margin: 0 }}>
              Stiffness Matrix [K]{'{u}'} = {'{F}'} &amp; Gaussian Solver
            </h3>
            <button
              className="eng-btn eng-btn-ghost"
              style={{ fontSize: '0.74rem', padding: '5px 10px' }}
              onClick={() => {
                setMatrix(DEFAULT_MATRIX);
                setVecB(DEFAULT_B);
              }}
            >
              Load 3-DOF Truss [K]
            </button>
          </div>

          <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 6 }}>MATRIX [K] (kN/mm)</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 72px)', gap: 6 }}>
                {matrix.map((row, r) =>
                  row.map((val, c) => (
                    <input
                      key={`${r}-${c}`}
                      type="number"
                      className="eng-input"
                      value={val}
                      onChange={(e) => updateCell(r, c, Number(e.target.value))}
                    />
                  ))
                )}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 6 }}>LOAD {'{F}'} (kN)</div>
              <div style={{ display: 'grid', gridTemplateColumns: '72px', gap: 6 }}>
                {vecB.map((val, r) => (
                  <input key={r} type="number" className="eng-input" value={val} onChange={(e) => updateB(r, Number(e.target.value))} />
                ))}
              </div>
            </div>
          </div>

          {err && <div style={{ color: '#fda4af', fontSize: '0.82rem' }}>{err}</div>}

          {result && (
            <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.8rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>Rank(K): <strong>{result.rank}</strong></div>
              <div>det(K): <strong>{result.determinant}</strong></div>
              <div style={{ gridColumn: '1 / -1', color: 'var(--accent-cyan)' }}>
                Nodal Displacements {'{u}'}: [{result.solution ? result.solution.join(', ') : 'Singular / No Unique Solution'}] mm
              </div>
            </div>
          )}
        </div>

        {/* 2D Linear Transformation Preview */}
        <div className="eng-card" style={{ padding: 18 }}>
          <h4 className="font-display" style={{ margin: '0 0 8px' }}>
            Linear Transformation (Top-Left 2×2 Submatrix on Unit Square)
          </h4>
          <svg viewBox="0 0 260 220" style={{ width: '100%', height: 220, background: '#060a13', borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
            <line x1={0} y1={cy} x2={260} y2={cy} stroke="rgba(148,163,184,0.2)" />
            <line x1={cx} y1={0} x2={cx} y2={220} stroke="rgba(148,163,184,0.2)" />
            <polygon points={pts.join(' ')} fill="rgba(34, 211, 238, 0.22)" stroke="#22d3ee" strokeWidth={2} />
          </svg>
        </div>
      </div>

      {/* Gaussian Elimination Steps */}
      {result?.steps && (
        <div className="eng-card" style={{ padding: 18 }}>
          <h4 className="font-display" style={{ margin: '0 0 12px' }}>
            Gaussian Elimination Intermediate Steps ([K | F] → RREF)
          </h4>
          <div className="grid-3">
            {result.steps.map((s: any, idx: number) => (
              <div key={idx} className="eng-panel" style={{ padding: 12 }}>
                <div style={{ fontSize: '0.76rem', color: 'var(--accent-cyan)', fontWeight: 600, marginBottom: 8 }}>
                  {idx + 1}. {s.description}
                </div>
                <table className="font-mono" style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
                  <tbody>
                    {s.matrix.map((row: number[], rIdx: number) => (
                      <tr key={rIdx}>
                        {row.map((v: number, cIdx: number) => (
                          <td
                            key={cIdx}
                            style={{
                              padding: '3px 6px',
                              textAlign: 'right',
                              borderLeft: cIdx === 3 ? '2px solid var(--accent-amber)' : 'none',
                            }}
                          >
                            {v}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

