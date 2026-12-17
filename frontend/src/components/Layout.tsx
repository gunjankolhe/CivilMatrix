import React, { useState } from 'react';
import {
  Activity,
  Box,
  Calculator,
  Compass,
  Cpu,
  Grid3X3,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Sliders,
  Sun,
  Waves,
  X,
} from 'lucide-react';
import { NavSection } from '../types';

interface LayoutProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  backendOnline: boolean;
  engineLabel?: string;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavSection; label: string; sub: string; icon: React.ReactNode; badge?: string }[] = [
  {
    id: 'dashboard',
    label: 'Command Overview',
    sub: 'Platform KPIs & Syllabus',
    icon: <LayoutDashboard size={18} />,
  },
  {
    id: 'truss',
    label: '2D/3D Truss Simulator',
    sub: 'Direct Stiffness [K]{u}={F}',
    icon: <Box size={18} />,
    badge: 'CORE',
  },
  {
    id: 'module1',
    label: 'M1: Calculus & Fourier',
    sub: 'Taylor, MVT, Cyclic Loads',
    icon: <Waves size={18} />,
  },
  {
    id: 'module2',
    label: 'M2: Partial Differentiation',
    sub: 'Euler, 3D Surface, Beam δ',
    icon: <Layers size={18} />,
  },
  {
    id: 'module3',
    label: 'M3: Optimization & Errors',
    sub: 'Jacobian, Lagrange, Section',
    icon: <Sliders size={18} />,
  },
  {
    id: 'module4',
    label: 'M4: Matrices & Linear Eq',
    sub: 'Rank, Gauss, Stiffness [K]',
    icon: <Grid3X3 size={18} />,
  },
  {
    id: 'module5',
    label: 'M5: Eigenvalues & Modes',
    sub: 'Cayley-Hamilton, Vibration',
    icon: <Activity size={18} />,
  },
];

export const Layout: React.FC<LayoutProps> = ({
  active,
  onSelect,
  theme,
  onToggleTheme,
  backendOnline,
  engineLabel,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((n) => n.id === active) || NAV_ITEMS[0];

  return (
    <div className="app-shell">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            zIndex: 35,
          }}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div
          style={{
            padding: '20px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 6,
                background: 'var(--accent-blue)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                boxShadow: '0 4px 16px rgba(34,211,238,0.35)',
              }}
            >
              <Compass size={22} />
            </div>
            <div>
              <div className="font-display" style={{ fontWeight: 700, fontSize: '1.05rem', letterSpacing: '0.04em' }}>
                CIVIL<span style={{ color: 'var(--accent-cyan)' }}>MATRIX</span>
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.03em' }}>
                SPPU MATH-I → STRUCTURAL AI
              </div>
            </div>
          </div>
          <button
            className="eng-btn eng-btn-ghost"
            style={{ padding: 6, display: 'none' }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav style={{ flex: 1, padding: '14px 12px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div
            style={{
              fontSize: '0.68rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--text-muted)',
              padding: '4px 10px 6px',
            }}
          >
            Engineering Workspace
          </div>
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item.id);
                  setMobileOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: isActive ? '1px solid rgba(34, 211, 238, 0.45)' : '1px solid transparent',
                  background: isActive
                    ? 'linear-gradient(90deg, rgba(37, 99, 235, 0.2), rgba(34, 211, 238, 0.08))'
                    : 'transparent',
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  transition: 'all 0.16s ease',
                }}
              >
                <span style={{ color: isActive ? 'var(--accent-cyan)' : 'var(--text-muted)', flexShrink: 0 }}>
                  {item.icon}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: isActive ? 600 : 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.sub}
                  </div>
                </div>
                {item.badge && (
                  <span
                    className="font-mono"
                    style={{
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: 999,
                      background: 'rgba(34, 211, 238, 0.16)',
                      color: 'var(--accent-cyan)',
                      border: '1px solid rgba(34, 211, 238, 0.35)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div style={{ padding: '14px 16px', borderTop: '1px solid var(--border-subtle)' }}>
          <div
            className="eng-panel"
            style={{
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: '0.75rem',
            }}
          >
            <Cpu size={16} style={{ color: backendOnline ? 'var(--accent-emerald)' : 'var(--accent-amber)', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {backendOnline ? 'SciPy Solver Online' : 'Client Fallback Mode'}
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {backendOnline ? engineLabel || 'NumPy + SciPy + SymPy' : 'Local TS Matrix Engine'}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="main-area blueprint-bg">
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 30,
            backdropFilter: 'blur(12px)',
            background: theme === 'dark' ? 'rgba(7, 11, 20, 0.82)' : 'rgba(241, 245, 249, 0.85)',
            borderBottom: '1px solid var(--border-subtle)',
            padding: '12px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              className="eng-btn eng-btn-ghost"
              onClick={() => setMobileOpen(true)}
              style={{ padding: '6px 10px' }}
              aria-label="Toggle navigation"
            >
              <Menu size={18} />
            </button>
            <div>
              <div className="font-display" style={{ fontSize: '1.08rem', fontWeight: 700 }}>
                {activeItem.label}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {activeItem.sub}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              className="font-mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 10px',
                borderRadius: 999,
                fontSize: '0.72rem',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-card)',
                color: 'var(--text-secondary)',
              }}
            >
              <Calculator size={13} style={{ color: 'var(--accent-cyan)' }} />
              SPPU FE Sem-I
            </div>
            <button
              className="eng-btn eng-btn-ghost"
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              style={{ padding: '7px 12px' }}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span style={{ fontSize: '0.78rem' }}>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </header>

        <main style={{ padding: '22px 24px 40px', maxWidth: 1480, width: '100%', margin: '0 auto' }}>
          {children}
        </main>
      </div>
    </div>
  );
};

