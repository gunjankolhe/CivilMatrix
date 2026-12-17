import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  Activity,
  ArrowRight,
  Box,
  Compass,
  Grid3X3,
  Layers,
  ShieldCheck,
  Sliders,
  Waves,
} from 'lucide-react';
import { NavSection } from '../types';

interface DashboardProps {
  onNavigate: (sec: NavSection) => void;
  backendOnline: boolean;
}

const MODULES: {
  id: NavSection;
  code: string;
  title: string;
  mathTopics: string;
  civilApp: string;
  icon: React.ReactNode;
  accent: string;
}[] = [
  {
    id: 'module1',
    code: 'UNIT 01',
    title: 'Calculus & Fourier Series',
    mathTopics: "Taylor & Maclaurin series, Rolle's & MVT, L'Hospital's Rule, Fourier harmonic expansion",
    civilApp: 'Periodic & cyclic bridge traffic, crane, and seismic loading approximation',
    icon: <Waves size={20} />,
    accent: '#22d3ee',
  },
  {
    id: 'module2',
    code: 'UNIT 02',
    title: 'Partial Differentiation',
    mathTopics: "Partial derivatives, Euler's theorem for homogeneous functions, Total derivatives, 3D surfaces",
    civilApp: 'Beam deflection δ(b, d, E) sensitivity to width, depth, and Young’s modulus',
    icon: <Layers size={20} />,
    accent: '#3b82f6',
  },
  {
    id: 'module3',
    code: 'UNIT 03',
    title: 'Applications of Partial Diff.',
    mathTopics: 'Jacobian determinant, Errors & approximations, Maxima/Minima, Lagrange multipliers',
    civilApp: 'Minimum-weight beam cross-section optimization under section modulus constraints',
    icon: <Sliders size={20} />,
    accent: '#10b981',
  },
  {
    id: 'module4',
    code: 'UNIT 04',
    title: 'Matrices & Linear Equations',
    mathTopics: 'Matrix rank, Gaussian elimination, Linear transformations, Stiffness matrix [K]',
    civilApp: 'Direct Stiffness Method [K]{u} = {F} for nodal displacements & member forces',
    icon: <Grid3X3 size={20} />,
    accent: '#f59e0b',
  },
  {
    id: 'module5',
    code: 'UNIT 05',
    title: 'Eigenvalues & Eigenvectors',
    mathTopics: 'Characteristic equation, Cayley-Hamilton theorem, Diagonalization, Quadratic forms',
    civilApp: 'Multi-story shear building natural frequencies (ωₙ) and structural mode shapes',
    icon: <Activity size={20} />,
    accent: '#a855f7',
  },
];

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate, backendOnline }) => {
  const miniCanvasRef = useRef<HTMLDivElement>(null);

  // Mini 3D rotating Pratt truss preview in the hero status card
  useEffect(() => {
    const el = miniCanvasRef.current;
    if (!el) return;
    const w = 136;
    const h = 88;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 50);
    camera.position.set(0, 1.8, 5.2);
    camera.lookAt(0, 0.4, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const group = new THREE.Group();
    const pts = [
      [-2, 0],
      [-1, 0],
      [0, 0],
      [1, 0],
      [2, 0],
      [-1, 0.9],
      [0, 0.9],
      [1, 0.9],
    ];
    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [5, 6], [6, 7],
      [0, 5], [1, 5], [2, 6], [3, 7], [4, 7],
      [5, 2], [7, 2],
    ];
    edges.forEach(([a, b], idx) => {
      [-0.45, 0.45].forEach((z) => {
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(pts[a][0], pts[a][1], z),
          new THREE.Vector3(pts[b][0], pts[b][1], z),
        ]);
        const mat = new THREE.LineBasicMaterial({ color: idx < 4 ? 0x22d3ee : idx < 6 ? 0xf43f5e : 0x38bdf8 });
        group.add(new THREE.Line(geo, mat));
      });
    });
    scene.add(group);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      group.rotation.y += 0.012;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
    };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Studio-Inspired Hero Fold */}
      <section
        className="eng-card"
        style={{
          padding: '34px 32px',
          background:
            'radial-gradient(circle at 82% 20%, rgba(34, 211, 238, 0.16), transparent 45%), radial-gradient(circle at 12% 85%, rgba(59, 130, 246, 0.14), transparent 50%), var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 28,
        }}
      >
        <div style={{ maxWidth: 680 }}>
          <div
            className="font-mono"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.7rem',
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'var(--accent-cyan)',
              background: 'rgba(34, 211, 238, 0.1)',
              border: '1px solid rgba(34, 211, 238, 0.25)',
              padding: '5px 12px',
              borderRadius: 999,
              marginBottom: 16,
            }}
          >
            <Compass size={13} /> SPPU Math-I • Structural Intelligence
          </div>
          <h1 className="studio-headline" style={{ margin: '0 0 14px', fontSize: 'clamp(2rem, 3.8vw, 3.1rem)' }}>
            Equations to{' '}
            <span className="studio-headline-accent">Structural Reality.</span>
          </h1>
          <p style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: '0.96rem', lineHeight: 1.65 }}>
            See how First-Year Engineering Mathematics powers real civil structures—from Fourier cyclic traffic loads
            and Lagrange cross-section optimization to 3D Finite-Element trusses and seismic vibration modes.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              className="eng-btn eng-btn-primary"
              style={{ padding: '11px 20px', fontSize: '0.88rem' }}
              onClick={() => onNavigate('truss')}
            >
              <Box size={17} /> Launch 3D Truss Lab <ArrowRight size={15} />
            </button>
            <button className="eng-btn eng-btn-ghost" onClick={() => onNavigate('module4')}>
              <Grid3X3 size={15} /> Inspect [K]{'{u}'} = {'{F}'}
            </button>
          </div>
        </div>

        {/* Floating Glassmorphic Live 3D Status Card */}
        <button
          onClick={() => onNavigate('truss')}
          className="eng-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '14px 16px',
            textAlign: 'left',
            cursor: 'pointer',
            background: 'rgba(10, 15, 24, 0.85)',
            borderColor: 'rgba(255, 255, 255, 0.14)',
          }}
        >
          <div
            ref={miniCanvasRef}
            style={{
              width: 136,
              height: 88,
              borderRadius: 10,
              background: '#060a12',
              border: '1px solid rgba(255,255,255,0.1)',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="font-mono" style={{ fontSize: '0.64rem', letterSpacing: '0.1em', color: 'var(--text-muted)', fontWeight: 700 }}>
              LIVE 3D SOLVER
            </span>
            <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
              Pratt &amp; Warren
              <br />
              Bridge Simulator
            </span>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--accent-cyan)', display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
              Open 3D Viewport <ArrowRight size={13} />
            </span>
          </div>
        </button>
      </section>

      {/* Project KPI Cards */}
      <section className="grid-4">
        {[
          { label: 'SPPU Syllabus Modules', value: '5 Units', sub: 'Calculus to Eigen-Vibration', color: '#22d3ee' },
          { label: 'Truss Bridge Presets', value: '4 Topologies', sub: 'Pratt, Warren, Howe, Cantilever', color: '#3b82f6' },
          { label: '3D Visualization Engine', value: 'Three.js + SVG', sub: 'Raycasting, Live Pulse & Traffic', color: '#10b981' },
          {
            label: 'Computation Backend',
            value: backendOnline ? 'FastAPI + SciPy' : 'TS Fallback',
            sub: backendOnline ? 'NumPy / SymPy symbolic active' : 'Client-side matrix solver',
            color: backendOnline ? '#10b981' : '#f59e0b',
          },
        ].map((stat) => (
          <div key={stat.label} className="eng-card" style={{ padding: '18px 20px' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              {stat.label}
            </div>
            <div className="font-display" style={{ fontSize: '1.45rem', fontWeight: 700, margin: '6px 0 4px', color: stat.color }}>
              {stat.value}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{stat.sub}</div>
          </div>
        ))}
      </section>

      {/* Module Cards */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 className="font-display" style={{ margin: 0, fontSize: '1.2rem' }}>
            SPPU Engineering Mathematics-I Modules
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} style={{ color: 'var(--accent-emerald)' }} /> Verified against NumPy/SciPy
          </span>
        </div>

        <div className="grid-3">
          {MODULES.map((m) => (
            <div
              key={m.id}
              className="eng-card"
              style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14, cursor: 'pointer' }}
              onClick={() => onNavigate(m.id)}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span
                    className="font-mono"
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      padding: '3px 9px',
                      borderRadius: 6,
                      background: `${m.accent}1f`,
                      color: m.accent,
                      border: `1px solid ${m.accent}40`,
                    }}
                  >
                    {m.code}
                  </span>
                  <span style={{ color: m.accent }}>{m.icon}</span>
                </div>
                <h3 className="font-display" style={{ margin: '0 0 8px', fontSize: '1.05rem' }}>
                  {m.title}
                </h3>
                <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  <strong>Math:</strong> {m.mathTopics}
                </p>
                <div className="eng-panel" style={{ padding: '9px 11px', fontSize: '0.79rem', color: 'var(--text-primary)' }}>
                  <strong style={{ color: m.accent }}>Civil App:</strong> {m.civilApp}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 600, color: m.accent }}>
                Open Interactive Lab <ArrowRight size={14} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
