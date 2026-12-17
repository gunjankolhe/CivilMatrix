import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { postApi } from '../utils/api';

export const Module2PartialDiff: React.FC = () => {
  const [expr, setExpr] = useState<string>('x**3 * y + 2*x*y**2');
  const [x0, setX0] = useState<number>(1.5);
  const [y0, setY0] = useState<number>(2.0);
  const [partialData, setPartialData] = useState<any>(null);

  // Civil Engineering Beam Sensitivity
  const [widthMm, setWidthMm] = useState<number>(300);
  const [depthMm, setDepthMm] = useState<number>(500);
  const [lengthM, setLengthM] = useState<number>(6);
  const [loadKnM, setLoadKnM] = useState<number>(25);
  const [eGpa, setEGpa] = useState<number>(25);
  const [beamData, setBeamData] = useState<any>(null);

  const surfaceRef = useRef<HTMLDivElement>(null);
  const beam3dRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    postApi('/partial/derivatives', { expr, x0, y0 })
      .then(setPartialData)
      .catch(() => {});
  }, [expr, x0, y0]);

  useEffect(() => {
    postApi('/partial/beam-sensitivity', {
      width_mm: widthMm,
      depth_mm: depthMm,
      length_m: lengthM,
      load_kn_m: loadKnM,
      e_gpa: eGpa,
    })
      .then(setBeamData)
      .catch(() => {});
  }, [widthMm, depthMm, lengthM, loadKnM, eGpa]);

  // Interactive Orbitable 3D Surface Plot using Three.js
  useEffect(() => {
    const el = surfaceRef.current;
    if (!el || !partialData?.surface) return;
    const { x: xs, y: ys, z: zs } = partialData.surface;
    const nx = xs.length;
    const ny = ys.length;
    if (nx < 2 || ny < 2) return;

    const w = el.clientWidth || 500;
    const h = 300;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);

    let theta = 0.65;
    let phi = 1.05;
    let radius = 8.2;
    const updateCam = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(0, 0, 0);
    };
    updateCam();

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dl = new THREE.DirectionalLight(0x38bdf8, 1.0);
    dl.position.set(5, 10, 6);
    scene.add(dl);

    const flatZ = zs.flat();
    const minZ = Math.min(...flatZ);
    const maxZ = Math.max(...flatZ);
    const zSpan = Math.max(1e-3, maxZ - minZ);

    const geo = new THREE.PlaneGeometry(4.8, 4.8, nx - 1, ny - 1);
    const pos = geo.attributes.position;
    const colors: number[] = [];

    for (let i = 0; i < ny; i++) {
      for (let j = 0; j < nx; j++) {
        const idx = i * nx + j;
        const normZ = ((zs[i][j] - minZ) / zSpan) * 2.4 - 1.2;
        pos.setZ(idx, normZ);
        const t = (zs[i][j] - minZ) / zSpan;
        colors.push(0.08 + 0.12 * t, 0.35 + 0.55 * t, 0.78 + 0.22 * t);
      }
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const solidMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      roughness: 0.4,
    });
    const solidMesh = new THREE.Mesh(geo, solidMat);
    solidMesh.rotation.x = -Math.PI / 2;
    scene.add(solidMesh);

    const wireMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.35 });
    const wireMesh = new THREE.Mesh(geo, wireMat);
    wireMesh.rotation.x = -Math.PI / 2;
    scene.add(wireMesh);

    // Marker sphere at center (x0, y0)
    const midI = Math.floor(ny / 2);
    const midJ = Math.floor(nx / 2);
    const centerZ = ((zs[midI][midJ] - minZ) / zSpan) * 2.4 - 1.2;
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.5 })
    );
    marker.position.set(0, centerZ, 0);
    scene.add(marker);

    let dragging = false;
    let lx = 0;
    let ly = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      theta -= (e.clientX - lx) * 0.008;
      phi = Math.max(0.25, Math.min(Math.PI - 0.25, phi - (e.clientY - ly) * 0.008));
      lx = e.clientX;
      ly = e.clientY;
      updateCam();
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(4, Math.min(18, radius + e.deltaY * 0.01));
      updateCam();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    let animId = 0;
    const renderLoop = () => {
      animId = requestAnimationFrame(renderLoop);
      if (!dragging) {
        theta += 0.003;
        updateCam();
      }
      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      renderer.dispose();
    };
  }, [partialData]);

  // Interactive 3D Deflected Beam Visualizer
  useEffect(() => {
    const el = beam3dRef.current;
    if (!el) return;

    const w = el.clientWidth || 500;
    const h = 230;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    let theta = 0.35;
    let phi = 1.18;
    let radius = 9.5;
    const updateCam = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(0, -0.2, 0);
    };
    updateCam();

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const dl = new THREE.DirectionalLight(0x38bdf8, 1.2);
    dl.position.set(4, 8, 6);
    scene.add(dl);

    const spanVis = Math.max(3.5, Math.min(8, lengthM * 0.85));
    const bVis = Math.max(0.2, (widthMm / 1000) * 1.4);
    const dVis = Math.max(0.25, (depthMm / 1000) * 1.4);
    const maxDeltaMm = beamData?.results?.max_deflection_mm ?? 6.0;
    const sagVis = Math.min(1.4, Math.max(0.08, maxDeltaMm * 0.035));

    const segs = 28;
    const beamGeo = new THREE.BoxGeometry(spanVis, dVis, bVis, segs, 1, 1);
    const pos = beamGeo.attributes.position;
    const colors: number[] = [];

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const normX = (x + spanVis / 2) / spanVis; // 0..1
      const shape = Math.sin(Math.PI * normX);
      pos.setY(i, y - sagVis * shape);
      // Color tension bottom (cyan) vs compression top (rose)
      if (y < 0) {
        colors.push(0.13, 0.83, 0.93);
      } else {
        colors.push(0.95, 0.25, 0.37);
      }
    }
    beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    beamGeo.computeVertexNormals();

    const beamMesh = new THREE.Mesh(
      beamGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.45 })
    );
    scene.add(beamMesh);

    // Support triangles
    [-spanVis / 2, spanVis / 2].forEach((sx) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.5, 4),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b })
      );
      cone.position.set(sx, -dVis / 2 - 0.25, 0);
      cone.rotation.y = Math.PI / 4;
      scene.add(cone);
    });

    // UDL load arrows above beam
    for (let k = -3; k <= 3; k++) {
      const ax = (k / 3.2) * (spanVis / 2);
      const arrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(ax, dVis / 2 + 1.0, 0),
        0.75,
        0x38bdf8,
        0.22,
        0.14
      );
      scene.add(arrow);
    }

    let dragging = false;
    let lx = 0;
    let ly = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      theta -= (e.clientX - lx) * 0.008;
      phi = Math.max(0.3, Math.min(Math.PI - 0.3, phi - (e.clientY - ly) * 0.008));
      lx = e.clientX;
      ly = e.clientY;
      updateCam();
    };
    const onUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let animId = 0;
    const loop = () => {
      animId = requestAnimationFrame(loop);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    };
  }, [widthMm, depthMm, lengthM, beamData]);

  const elasticityChart = beamData
    ? [
        { param: 'Width (b)', elasticity: Math.abs(beamData.partials.elasticity_b) },
        { param: 'Depth (d)', elasticity: Math.abs(beamData.partials.elasticity_d) },
        { param: 'Modulus (E)', elasticity: Math.abs(beamData.partials.elasticity_E) },
      ]
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 className="font-display" style={{ margin: 0 }}>
            Partial Derivatives &amp; Euler&apos;s Theorem
          </h3>
          <div>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>MULTIVARIABLE FUNCTION f(x, y)</label>
            <input className="eng-input" value={expr} onChange={(e) => setExpr(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>x₀</label>
              <input type="number" step="0.5" className="eng-input" value={x0} onChange={(e) => setX0(Number(e.target.value))} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>y₀</label>
              <input type="number" step="0.5" className="eng-input" value={y0} onChange={(e) => setY0(Number(e.target.value))} />
            </div>
          </div>

          {partialData && (
            <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div>∂f/∂x = {partialData.fx} &nbsp;→&nbsp; {partialData.values_at_point.fx}</div>
              <div>∂f/∂y = {partialData.fy} &nbsp;→&nbsp; {partialData.values_at_point.fy}</div>
              <div>∂²f/∂x² = {partialData.fxx} | ∂²f/∂y² = {partialData.fyy}</div>
              <div style={{ color: 'var(--accent-cyan)' }}>
                Euler Check (x·fx + y·fy): {partialData.euler.lhs_val}{' '}
                {partialData.euler.is_homogeneous ? `(Homogeneous degree n = ${partialData.euler.degree})` : '(Non-homogeneous)'}
              </div>
            </div>
          )}
        </div>

        <div className="eng-card" style={{ padding: 18 }}>
          <h4 className="font-display" style={{ margin: '0 0 10px' }}>
            Interactive 3D Surface z = f(x, y) (Drag to Orbit • Scroll to Zoom)
          </h4>
          <div ref={surfaceRef} style={{ width: '100%', height: 300, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)' }} />
        </div>
      </div>

      {/* Civil Engineering Application */}
      <div className="eng-card" style={{ padding: 18 }}>
        <h3 className="font-display" style={{ margin: '0 0 12px' }}>
          Civil Application: 3D Beam Deflection Sensitivity δ(b, d, E) = 5wL⁴ / (384EI)
        </h3>
        <div className="grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Beam Width b</span>
                <span className="font-mono">{widthMm} mm</span>
              </div>
              <input type="range" min={150} max={600} step={10} value={widthMm} onChange={(e) => setWidthMm(Number(e.target.value))} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Beam Depth d</span>
                <span className="font-mono">{depthMm} mm</span>
              </div>
              <input type="range" min={250} max={900} step={10} value={depthMm} onChange={(e) => setDepthMm(Number(e.target.value))} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Span Length L / UDL w / Concrete E</span>
                <span className="font-mono">{lengthM}m / {loadKnM}kN/m / {eGpa}GPa</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 4 }}>
                <input type="number" className="eng-input" value={lengthM} onChange={(e) => setLengthM(Number(e.target.value))} />
                <input type="number" className="eng-input" value={loadKnM} onChange={(e) => setLoadKnM(Number(e.target.value))} />
                <input type="number" className="eng-input" value={eGpa} onChange={(e) => setEGpa(Number(e.target.value))} />
              </div>
            </div>

            {beamData && (
              <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.8rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>Max Deflection δ: <strong style={{ color: 'var(--accent-cyan)' }}>{beamData.results.max_deflection_mm} mm</strong></div>
                <div>Bending Stress σ: <strong>{beamData.results.max_bending_stress_mpa} MPa</strong></div>
                <div>∂δ/∂b: {beamData.partials.d_delta_db_mm_per_mm} mm/mm</div>
                <div>∂δ/∂d: <strong style={{ color: 'var(--accent-emerald)' }}>{beamData.partials.d_delta_dd_mm_per_mm} mm/mm</strong></div>
              </div>
            )}

            <div style={{ width: '100%', height: 170 }}>
              <ResponsiveContainer>
                <BarChart data={elasticityChart}>
                  <CartesianGrid stroke="rgba(148,163,184,0.14)" />
                  <XAxis dataKey="param" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b' }} />
                  <Bar dataKey="elasticity" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
              Interactive 3D Deflected Beam (Drag to Orbit • Rose = Compression Top, Cyan = Tension Bottom)
            </div>
            <div ref={beam3dRef} style={{ width: '100%', height: 230, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)' }} />
          </div>
        </div>
      </div>
    </div>
  );
};
