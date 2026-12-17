import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { postApi } from '../utils/api';

type Tab = 'fourier' | 'taylor' | 'mvt' | 'lhospital';

export const Module1Calculus: React.FC = () => {
  const [tab, setTab] = useState<Tab>('fourier');

  // Fourier state
  const [pattern, setPattern] = useState<string>('square');
  const [amplitude, setAmplitude] = useState<number>(50);
  const [period, setPeriod] = useState<number>(4);
  const [harmonics, setHarmonics] = useState<number>(7);
  const [fourierData, setFourierData] = useState<any>(null);

  // Taylor state
  const [tExpr, setTExpr] = useState<string>('sin(x)');
  const [tCenter, setTCenter] = useState<number>(0);
  const [tOrder, setTOrder] = useState<number>(5);
  const [taylorData, setTaylorData] = useState<any>(null);

  // MVT state
  const [mExpr, setMExpr] = useState<string>('x**3 - 3*x + 2');
  const [mA, setMA] = useState<number>(-1.5);
  const [mB, setMB] = useState<number>(2);
  const [mvtData, setMvtData] = useState<any>(null);

  // L'Hospital state
  const [lNum, setLNum] = useState<string>('sin(x) - x');
  const [lDen, setLDen] = useState<string>('x**3');
  const [lPt, setLPt] = useState<number>(0);
  const [lhData, setLhData] = useState<any>(null);

  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setErr(null);
    if (tab === 'fourier') {
      postApi('/calculus/fourier', { pattern, amplitude, period, harmonics })
        .then(setFourierData)
        .catch((e) => setErr(e.message));
    } else if (tab === 'taylor') {
      postApi('/calculus/taylor', { expr: tExpr, center: tCenter, order: tOrder, x_min: -6.28, x_max: 6.28 })
        .then(setTaylorData)
        .catch((e) => setErr(e.message));
    } else if (tab === 'mvt') {
      postApi('/calculus/mvt', { expr: mExpr, a: mA, b: mB })
        .then(setMvtData)
        .catch((e) => setErr(e.message));
    } else if (tab === 'lhospital') {
      postApi('/calculus/lhospital', { numerator: lNum, denominator: lDen, point: lPt })
        .then(setLhData)
        .catch((e) => setErr(e.message));
    }
  }, [tab, pattern, amplitude, period, harmonics, tExpr, tCenter, tOrder, mExpr, mA, mB, lNum, lDen, lPt]);

  const fourierChartRows =
    fourierData?.plot?.t?.map((tVal: number, i: number) => ({
      t: tVal,
      Exact: fourierData.plot.exact[i],
      Fourier: fourierData.plot.approx[i],
    })) || [];

  const taylorChartRows =
    taylorData?.plot?.x?.map((xVal: number, i: number) => ({
      x: xVal,
      Exact: taylorData.plot.exact[i],
      Taylor: taylorData.plot.approx[i],
    })) || [];

  const mvtChartRows =
    mvtData?.plot?.x?.map((xVal: number, i: number) => ({
      x: xVal,
      'f(x)': mvtData.plot.fx[i],
      Secant: mvtData.plot.secant[i],
      Tangent: mvtData.plot.tangents?.[0]?.y?.[i] ?? null,
    })) || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="eng-card" style={{ padding: '14px 18px', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {[
          { id: 'fourier', label: 'Fourier Periodic Loads (Civil App)' },
          { id: 'taylor', label: 'Taylor & Maclaurin Series' },
          { id: 'mvt', label: "Rolle's & Mean Value Theorem" },
          { id: 'lhospital', label: "L'Hospital's Rule" },
        ].map((t) => (
          <button
            key={t.id}
            className={`eng-btn ${tab === t.id ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
            onClick={() => setTab(t.id as Tab)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {err && (
        <div className="eng-card" style={{ padding: 12, color: '#fda4af', borderColor: 'rgba(244,63,94,0.4)' }}>
          {err}
        </div>
      )}

      {tab === 'fourier' && (
        <div className="grid-2">
          <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 className="font-display" style={{ margin: 0 }}>
              Harmonic Analysis of Cyclic Bridge Loads
            </h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Approximate discontinuous traffic, crane, or seismic load cycles f(t) using Fourier series harmonics{' '}
              <span className="font-mono">a₀/2 + Σ(aₙ cos(nω₀t) + bₙ sin(nω₀t))</span>.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>LOAD WAVEFORM</label>
                <select className="eng-input" value={pattern} onChange={(e) => setPattern(e.target.value)}>
                  <option value="square">Square Cyclic Traffic Load</option>
                  <option value="sawtooth">Sawtooth Crane Ratchet Load</option>
                  <option value="triangular">Triangular Symmetric Pulse</option>
                  <option value="halfwave">Half-Sine Pedestrian Impact</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>AMPLITUDE (kN/m)</label>
                <input type="number" className="eng-input" value={amplitude} onChange={(e) => setAmplitude(Number(e.target.value))} />
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Period T (seconds)</span>
                <span className="font-mono">{period} s</span>
              </div>
              <input type="range" min={1} max={10} step={0.5} value={period} onChange={(e) => setPeriod(Number(e.target.value))} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span>Fourier Harmonics (N)</span>
                <span className="font-mono">N = {harmonics}</span>
              </div>
              <input type="range" min={1} max={25} step={1} value={harmonics} onChange={(e) => setHarmonics(Number(e.target.value))} />
            </div>
            {fourierData && (
              <div className="eng-panel" style={{ padding: 12, display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                <span>
                  DC Offset a₀/2: <strong className="font-mono">{(fourierData.a0 / 2).toFixed(2)} kN/m</strong>
                </span>
                <span>
                  RMS Approximation Error: <strong className="font-mono" style={{ color: 'var(--accent-cyan)' }}>{fourierData.rms_error} kN/m</strong>
                </span>
              </div>
            )}
          </div>

          <div className="eng-card" style={{ padding: 18 }}>
            <h4 className="font-display" style={{ margin: '0 0 10px' }}>
              Load Pattern vs Fourier Approximation
            </h4>
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <LineChart data={fourierChartRows}>
                  <CartesianGrid stroke="rgba(148,163,184,0.14)" />
                  <XAxis dataKey="t" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b' }} />
                  <Legend />
                  <Line type="monotone" dataKey="Exact" stroke="#64748b" dot={false} strokeWidth={2} strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="Fourier" stroke="#22d3ee" dot={false} strokeWidth={2.4} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {fourierData?.spectrum && (
            <div className="eng-card" style={{ padding: 18, gridColumn: '1 / -1' }}>
              <h4 className="font-display" style={{ margin: '0 0 10px' }}>
                Harmonic Frequency Spectrum (|cₙ| = √(aₙ² + bₙ²))
              </h4>
              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={fourierData.spectrum}>
                    <CartesianGrid stroke="rgba(148,163,184,0.14)" />
                    <XAxis dataKey="n" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b' }} />
                    <Bar dataKey="magnitude" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'taylor' && (
        <div className="grid-2">
          <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 className="font-display" style={{ margin: 0 }}>
              Taylor &amp; Maclaurin Series Expansion
            </h3>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>FUNCTION f(x)</label>
              <input className="eng-input" value={tExpr} onChange={(e) => setTExpr(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>CENTER a (0 = Maclaurin)</label>
                <input type="number" step="0.5" className="eng-input" value={tCenter} onChange={(e) => setTCenter(Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ORDER ({tOrder})</label>
                <input type="range" min={1} max={11} value={tOrder} onChange={(e) => setTOrder(Number(e.target.value))} />
              </div>
            </div>
            {taylorData && (
              <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.82rem', color: 'var(--accent-cyan)', overflowX: 'auto' }}>
                P(x) = {taylorData.polynomial}
              </div>
            )}
          </div>
          <div className="eng-card" style={{ padding: 18 }}>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <LineChart data={taylorChartRows}>
                  <CartesianGrid stroke="rgba(148,163,184,0.14)" />
                  <XAxis dataKey="x" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} domain={[-4, 4]} />
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b' }} />
                  <Legend />
                  <Line type="monotone" dataKey="Exact" stroke="#64748b" dot={false} strokeWidth={2} strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="Taylor" stroke="#22d3ee" dot={false} strokeWidth={2.4} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'mvt' && (
        <div className="grid-2">
          <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h3 className="font-display" style={{ margin: 0 }}>
              Rolle&apos;s Theorem &amp; Lagrange Mean Value Theorem
            </h3>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>f(x)</label>
              <input className="eng-input" value={mExpr} onChange={(e) => setMExpr(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Interval Start (a)</label>
                <input type="number" step="0.5" className="eng-input" value={mA} onChange={(e) => setMA(Number(e.target.value))} />
              </div>
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Interval End (b)</label>
                <input type="number" step="0.5" className="eng-input" value={mB} onChange={(e) => setMB(Number(e.target.value))} />
              </div>
            </div>
            {mvtData && (
              <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div>f&apos;(x) = {mvtData.derivative}</div>
                <div>Secant Slope = {mvtData.secant_slope}</div>
                <div>Rolle&apos;s Condition f(a)=f(b): {mvtData.rolles_applicable ? 'Satisfied' : 'General MVT'}</div>
                <div style={{ color: 'var(--accent-cyan)' }}>Mean Value Point(s) c ∈ (a, b): {mvtData.c_points.join(', ') || 'None'}</div>
              </div>
            )}
          </div>
          <div className="eng-card" style={{ padding: 18 }}>
            <div style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer>
                <LineChart data={mvtChartRows}>
                  <CartesianGrid stroke="rgba(148,163,184,0.14)" />
                  <XAxis dataKey="x" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b' }} />
                  <Legend />
                  <Line type="monotone" dataKey="f(x)" stroke="#3b82f6" dot={false} strokeWidth={2.4} />
                  <Line type="monotone" dataKey="Secant" stroke="#f59e0b" dot={false} strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="Tangent" stroke="#22d3ee" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'lhospital' && (
        <div className="eng-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 className="font-display" style={{ margin: 0 }}>
            L&apos;Hospital&apos;s Rule Step-by-Step Calculator
          </h3>
          <div className="grid-3">
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>NUMERATOR f(x)</label>
              <input className="eng-input" value={lNum} onChange={(e) => setLNum(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>DENOMINATOR g(x)</label>
              <input className="eng-input" value={lDen} onChange={(e) => setLDen(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>LIMIT x →</label>
              <input type="number" className="eng-input" value={lPt} onChange={(e) => setLPt(Number(e.target.value))} />
            </div>
          </div>
          {lhData && (
            <>
              <div className="eng-panel font-mono" style={{ padding: 12, fontSize: '0.92rem', color: 'var(--accent-cyan)' }}>
                lim (x → {lhData.point}) [{lhData.numerator}] / [{lhData.denominator}] = <strong>{lhData.limit}</strong>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {lhData.steps.map((s: any) => (
                  <div key={s.step} className="eng-panel font-mono" style={{ padding: '8px 12px', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
                    <span>
                      Step {s.step}: ({s.numerator}) / ({s.denominator})
                    </span>
                    <span style={{ color: s.indeterminate ? 'var(--accent-amber)' : 'var(--accent-emerald)' }}>
                      {s.indeterminate ? `Indeterminate (${s.indeterminate}) → Differentiate` : `Evaluates to ${s.num_at_point} / ${s.den_at_point}`}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

