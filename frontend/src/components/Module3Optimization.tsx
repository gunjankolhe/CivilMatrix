import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { postApi } from '../utils/api';

export const Module3Optimization: React.FC = () => {
  // Jacobian
  const [uStr, setUStr] = useState('x**2 - y**2');
  const [vStr, setVStr] = useState('2*x*y');
  const [jx, setJx] = useState(2);
  const [jy, setJy] = useState(1);
  const [jacData, setJacData] = useState<any>(null);

  // Error & Approximation
  const [errB, setErrB] = useState(300);
  const [errD, setErrD] = useState(500);
  const [errDb, setErrDb] = useState(3);
  const [errDd, setErrDd] = useState(5);
  const [errData, setErrData] = useState<any>(null);

  // Beam Section Optimization
  const [zReq, setZReq] = useState(1200);
  const [minWidth, setMinWidth] = useState(150);
  const [maxDepth, setMaxDepth] = useState(650);
  const [optData, setOptData] = useState<any>(null);
  const section3dRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    postApi('/optimization/jacobian', { u: uStr, v: vStr, x0: jx, y0: jy }).then(setJacData).catch(() => {});
  }, [uStr, vStr, jx, jy]);

  useEffect(() => {
    postApi('/optimization/error-approx', { width_mm: errB, depth_mm: errD, dx_mm: errDb, dy_mm: errDd })
      .then(setErrData)
      .catch(() => {});
  }, [errB, errD, errDb, errDd]);

  useEffect(() => {
    postApi('/optimization/beam-section', {
      required_section_modulus_cm3: zReq,
      min_width_mm: minWidth,
      max_depth_mm: maxDepth,
      aspect_ratio_max: 2.5,
    })
      .then(setOptData)
      .catch(() => {});
  }, [zReq, minWidth, maxDepth]);

  // 3D Optimal Beam Cross-Section Preview
  useEffect(() => {
    const el = section3dRef.current;
    if (!el || !optData?.optimal) return;
    const w = el.clientWidth || 360;
    const h = 220;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(2.8, 2.0, 3.6);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dl = new THREE.DirectionalLight(0x38bdf8, 1.1);
    dl.position.set(4, 6, 5);
    scene.add(dl);

    const bVis = Math.max(0.3, (optData.optimal.width_mm / 500) * 1.4);
    const dVis = Math.max(0.4, (optData.optimal.depth_mm / 500) * 1.4);

    const geo = new THREE.BoxGeometry(bVis, dVis, 2.4, 2, 12, 2);
    const pos = geo.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = (y / dVis) + 0.5; // 0 bottom (tension cyan) -> 1 top (compression rose)
      colors.push(0.13 + 0.82 * t, 0.83 - 0.58 * t, 0.93 - 0.55 * t);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.45 })
    );
    scene.add(mesh);

    // Neutral axis plane
    const naGeo = new THREE.PlaneGeometry(bVis + 0.35, 2.6);
    const naMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.35 });
    const naMesh = new THREE.Mesh(naGeo, naMat);
    naMesh.rotation.x = Math.PI / 2;
    scene.add(naMesh);

    let animId = 0;
    const loop = () => {
      animId = requestAnimationFrame(loop);
      mesh.rotation.y += 0.008;
      naMesh.rotation.z = -mesh.rotation.y;
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
    };
  }, [optData]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        {/* Jacobian */}
        <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 className="font-display" style={{ margin: 0 }}>
            Jacobian Matrix &amp; Determinant
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>u(x, y)</label>
              <input className="eng-input" value={uStr} onChange={(e) => setUStr(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>v(x, y)</label>
              <input className="eng-input" value={vStr} onChange={(e) => setVStr(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>x₀</label>
              <input type="number" className="eng-input" value={jx} onChange={(e) => setJx(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>y₀</label>
              <input type="number" className="eng-input" value={jy} onChange={(e) => setJy(Number(e.target.value))} />
            </div>
          </div>
          {jacData && (
            <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div>J = [[{jacData.jacobian_symbolic[0].join(', ')}], [{jacData.jacobian_symbolic[1].join(', ')}]]</div>
              <div>det(J) = {jacData.determinant_symbolic}</div>
              <div style={{ color: 'var(--accent-cyan)' }}>
                At ({jx}, {jy}): det(J) = {jacData.determinant_numeric} ({jacData.invertible ? 'Invertible' : 'Singular'})
              </div>
            </div>
          )}
        </div>

        {/* Errors & Approximations */}
        <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 className="font-display" style={{ margin: 0 }}>
            Errors &amp; Approximations (Formwork Tolerance)
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Width b (mm)</label>
              <input type="number" className="eng-input" value={errB} onChange={(e) => setErrB(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Depth d (mm)</label>
              <input type="number" className="eng-input" value={errD} onChange={(e) => setErrD(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Tolerance Δb (mm)</label>
              <input type="number" className="eng-input" value={errDb} onChange={(e) => setErrDb(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Tolerance Δd (mm)</label>
              <input type="number" className="eng-input" value={errDd} onChange={(e) => setErrDd(Number(e.target.value))} />
            </div>
          </div>
          {errData && (
            <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div>% Error in b: {errData.rel_error_b_pct}% | % Error in d: {errData.rel_error_d_pct}%</div>
              <div>% Error in Z (bd²/6): {errData.rel_error_Z_pct}%</div>
              <div style={{ color: 'var(--accent-amber)' }}>% Error in I (bd³/12): {errData.rel_error_I_pct}%</div>
            </div>
          )}
        </div>
      </div>

      {/* Lagrange Cross-Section Optimization */}
      <div className="eng-card" style={{ padding: 18 }}>
        <h3 className="font-display" style={{ margin: '0 0 12px' }}>
          Civil Application: Lagrange Beam Cross-Section Optimization (Minimize Area A = b·d)
        </h3>
        <div className="grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Required Section Modulus Z_req</span>
                <span className="font-mono">{zReq} cm³</span>
              </div>
              <input type="range" min={400} max={3500} step={50} value={zReq} onChange={(e) => setZReq(Number(e.target.value))} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Min Width b_min</span>
                <span className="font-mono">{minWidth} mm</span>
              </div>
              <input type="range" min={120} max={350} step={10} value={minWidth} onChange={(e) => setMinWidth(Number(e.target.value))} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Max Architectural Depth d_max</span>
                <span className="font-mono">{maxDepth} mm</span>
              </div>
              <input type="range" min={300} max={900} step={10} value={maxDepth} onChange={(e) => setMaxDepth(Number(e.target.value))} />
            </div>

            {optData?.optimal && (
              <div className="eng-panel font-mono" style={{ padding: 14, fontSize: '0.82rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>Optimal Width b*: <strong style={{ color: 'var(--accent-cyan)' }}>{optData.optimal.width_mm} mm</strong></div>
                <div>Optimal Depth d*: <strong style={{ color: 'var(--accent-cyan)' }}>{optData.optimal.depth_mm} mm</strong></div>
                <div>Min Area A*: <strong style={{ color: 'var(--accent-emerald)' }}>{optData.optimal.area_cm2} cm²</strong></div>
                <div>Lagrange λ: <strong>{optData.optimal.lagrange_multiplier_mm2_per_mm3}</strong></div>
              </div>
            )}

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                3D Optimal Section (b* × d*) with Neutral Axis &amp; Bending Stress Gradient
              </div>
              <div ref={section3dRef} style={{ width: '100%', height: 220, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)' }} />
            </div>
          </div>

          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <LineChart data={optData?.curve || []}>
                <CartesianGrid stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="depth_mm" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b' }} />
                <Legend />
                <Line type="monotone" dataKey="area_cm2" name="Area (cm²)" stroke="#10b981" dot={false} strokeWidth={2.4} />
                <Line type="monotone" dataKey="width_mm" name="Width b (mm)" stroke="#22d3ee" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

