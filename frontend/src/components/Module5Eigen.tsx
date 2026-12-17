import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Pause, Play } from 'lucide-react';
import { postApi } from '../utils/api';

const DEFAULT_A = [
  [4, -2, 0],
  [-2, 4, -2],
  [0, -2, 2],
];

export const Module5Eigen: React.FC = () => {
  const [matrix, setMatrix] = useState<number[][]>(DEFAULT_A);
  const [eigenData, setEigenData] = useState<any>(null);

  // 3-Story Shear Building Vibration
  const [masses, setMasses] = useState<number[]>([40, 35, 30]); // tons
  const [stiffnesses, setStiffnesses] = useState<number[]>([18000, 14000, 10000]); // kN/m
  const [vibData, setVibData] = useState<any>(null);
  const [activeMode, setActiveMode] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(true);
  const playingRef = useRef(playing);
  playingRef.current = playing;

  const bldg3dRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    postApi('/eigen/analyze', { matrix }).then(setEigenData).catch(() => {});
  }, [matrix]);

  useEffect(() => {
    postApi('/eigen/vibration', { masses_tons: masses, stiffness_kn_m: stiffnesses })
      .then(setVibData)
      .catch(() => {});
  }, [masses, stiffnesses]);

  const updateCell = (r: number, c: number, val: number) => {
    setMatrix((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? val : v)) : row)));
  };

  const selectedMode = vibData?.modes?.[activeMode];

  // Interactive 3D Animated Shear Building
  useEffect(() => {
    const el = bldg3dRef.current;
    if (!el || !selectedMode) return;

    const w = el.clientWidth || 440;
    const h = 290;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);

    const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
    let theta = 0.55;
    let phi = 1.15;
    let radius = 9.2;
    const updateCam = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        2.2 + radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(0, 2.2, 0);
    };
    updateCam();

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.78));
    const dl = new THREE.DirectionalLight(0x38bdf8, 1.3);
    dl.position.set(6, 12, 8);
    scene.add(dl);

    const grid = new THREE.GridHelper(16, 16, 0x1e3a5f, 0x0e1c30);
    scene.add(grid);

    // Base foundation
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.25, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    base.position.set(0, 0.125, 0);
    scene.add(base);

    const storyH = 1.45;
    const halfW = 1.1;
    const slabs: THREE.Mesh[] = [];
    const columns: { mesh: THREE.Mesh; xOff: number; zOff: number; floorIdx: number }[] = [];

    for (let i = 0; i < 3; i++) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.22, 2.5),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x0ea5e9, emissiveIntensity: 0.2, metalness: 0.4, roughness: 0.35 })
      );
      slab.position.set(0, (i + 1) * storyH, 0);
      scene.add(slab);
      slabs.push(slab);

      [
        [-halfW, -halfW],
        [halfW, -halfW],
        [-halfW, halfW],
        [halfW, halfW],
      ].forEach(([xo, zo]) => {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 1, 10),
          new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.5, roughness: 0.3 })
        );
        scene.add(col);
        columns.push({ mesh: col, xOff: xo, zOff: zo, floorIdx: i });
      });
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

    const upVec = new THREE.Vector3(0, 1, 0);
    let t = 0;
    let animId = 0;
    const speed = Math.max(0.04, Math.min(0.18, selectedMode.freq_hz * 0.025));

    const loop = () => {
      animId = requestAnimationFrame(loop);
      if (playingRef.current) t += speed;
      const sway = Math.sin(t) * 0.75;

      const xFloors = [0, 1, 2].map((i) => (selectedMode.shape[i] ?? 0) * sway);
      slabs.forEach((slab, i) => {
        slab.position.x = xFloors[i];
      });

      columns.forEach((c) => {
        const xBot = c.floorIdx === 0 ? 0 : xFloors[c.floorIdx - 1];
        const yBot = c.floorIdx === 0 ? 0.25 : c.floorIdx * storyH;
        const xTop = xFloors[c.floorIdx];
        const yTop = (c.floorIdx + 1) * storyH;

        const p1 = new THREE.Vector3(xBot + c.xOff, yBot, c.zOff);
        const p2 = new THREE.Vector3(xTop + c.xOff, yTop, c.zOff);
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        c.mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
        c.mesh.scale.set(1, len, 1);
        c.mesh.quaternion.setFromUnitVectors(upVec, dir.normalize());
      });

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
  }, [selectedMode]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="grid-2">
        <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 className="font-display" style={{ margin: 0 }}>
            Eigenvalues, Cayley-Hamilton &amp; Diagonalization
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 74px)', gap: 6 }}>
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

          {eigenData && (
            <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                Characteristic Eq: <strong style={{ color: 'var(--accent-cyan)' }}>{eigenData.characteristic_equation}</strong>
              </div>
              <div>
                Cayley-Hamilton p(A) ≈ 0:{' '}
                <strong style={{ color: eigenData.cayley_hamilton_verified ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                  {eigenData.cayley_hamilton_verified ? 'VERIFIED' : 'CHECK'} (max residual {eigenData.cayley_hamilton_residual})
                </strong>
              </div>
              <div>
                Diagonalizable (P⁻¹AP = D): <strong>{eigenData.diagonalizable ? 'Yes' : 'No'}</strong>
              </div>
            </div>
          )}
        </div>

        <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h4 className="font-display" style={{ margin: 0 }}>
            Eigenpairs (λᵢ, vᵢ) &amp; Quadratic Form Axes
          </h4>
          {eigenData?.eigenpairs?.map((ep: any, idx: number) => (
            <div key={idx} className="eng-panel font-mono" style={{ padding: '10px 12px', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>λ{idx + 1} = {ep.eigenvalue}</span>
              <span>v{idx + 1} = [{ep.eigenvector.join(', ')}]</span>
            </div>
          ))}
        </div>
      </div>

      {/* Civil Application: 3-Story Shear Building Vibration */}
      <div className="eng-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h3 className="font-display" style={{ margin: 0 }}>
            Civil Application: 3D Animated Building Vibration Modes ([K]Φ = ω²[M]Φ)
          </h3>
          <button className={`eng-btn ${playing ? 'eng-btn-primary' : 'eng-btn-ghost'}`} onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? 'Pause Oscillation' : 'Play Oscillation'}
          </button>
        </div>

        <div className="grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[0, 1, 2].map((floor) => (
              <div key={floor} className="eng-panel" style={{ padding: 12, display: 'grid', gridTemplateColumns: '80px 1fr 1fr', gap: 10, alignItems: 'center' }}>
                <span className="font-display" style={{ fontWeight: 700 }}>
                  Floor {floor + 1}
                </span>
                <div>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Mass (tons)</label>
                  <input
                    type="number"
                    className="eng-input"
                    value={masses[floor]}
                    onChange={(e) => {
                      const next = [...masses];
                      next[floor] = Math.max(5, Number(e.target.value));
                      setMasses(next);
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Stiffness k (kN/m)</label>
                  <input
                    type="number"
                    step={1000}
                    className="eng-input"
                    value={stiffnesses[floor]}
                    onChange={(e) => {
                      const next = [...stiffnesses];
                      next[floor] = Math.max(1000, Number(e.target.value));
                      setStiffnesses(next);
                    }}
                  />
                </div>
              </div>
            ))}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {vibData?.modes?.map((m: any, idx: number) => (
                <button
                  key={m.mode}
                  className={`eng-btn ${activeMode === idx ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
                  onClick={() => setActiveMode(idx)}
                >
                  Mode {m.mode} ({m.freq_hz} Hz)
                </button>
              ))}
            </div>

            {selectedMode && (
              <div className="eng-panel font-mono" style={{ padding: 10, fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
                <span>ω = {selectedMode.omega_rad_s} rad/s</span>
                <span style={{ color: 'var(--accent-cyan)' }}>f = {selectedMode.freq_hz} Hz</span>
                <span>T = {selectedMode.period_s} s</span>
              </div>
            )}
          </div>

          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
              Interactive 3D Shear Frame (Drag to Orbit) — Mode {selectedMode?.mode ?? 1} Shape: [{selectedMode?.shape?.join(', ')}]
            </div>
            <div ref={bldg3dRef} style={{ width: '100%', height: 290, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)' }} />
          </div>
        </div>
      </div>
    </div>
  );
};
