import React, { useEffect, useMemo, useState } from 'react';
import { Box, Eye, Layers, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { SupportType, TrussMember, TrussNode, TrussSolveResponse } from '../types';
import { MATERIAL_PRESETS, TRUSS_PRESETS } from '../utils/trussPresets';
import { postApi } from '../utils/api';
import { solveTrussClientFallback } from '../utils/mathFallback';
import { Truss3DView } from './Truss3DView';

export const TrussSimulator: React.FC = () => {
  const [presetId, setPresetId] = useState<string>('pratt');
  const [nodes, setNodes] = useState<TrussNode[]>(() => TRUSS_PRESETS[0].nodes);
  const [members, setMembers] = useState<TrussMember[]>(() => TRUSS_PRESETS[0].members);
  const [materialId, setMaterialId] = useState<string>('steel_a36');
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('3d');
  const [deformScale, setDeformScale] = useState<number>(60);
  const [movingLoadPos, setMovingLoadPos] = useState<number | null>(null);
  const [movingLoadKn, setMovingLoadKn] = useState<number>(120);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('N3');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('M12');
  const [inspectorTab, setInspectorTab] = useState<'members' | 'nodes' | 'matrix'>('members');

  const [solution, setSolution] = useState<TrussSolveResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New joint / member form states
  const [newNodeX, setNewNodeX] = useState<number>(8);
  const [newNodeY, setNewNodeY] = useState<number>(5.5);
  const [newMemStart, setNewMemStart] = useState<string>('N6');
  const [newMemEnd, setNewMemEnd] = useState<string>('N7');
  const [newMemArea, setNewMemArea] = useState<number>(25);

  const material = useMemo(
    () => MATERIAL_PRESETS.find((m) => m.id === materialId) || MATERIAL_PRESETS[0],
    [materialId]
  );

  const loadPreset = (id: string) => {
    const p = TRUSS_PRESETS.find((t) => t.id === id) || TRUSS_PRESETS[0];
    setPresetId(p.id);
    setNodes(p.nodes.map((n) => ({ ...n })));
    setMembers(p.members.map((m) => ({ ...m })));
    setSelectedNodeId(p.nodes[Math.min(2, p.nodes.length - 1)]?.id || p.nodes[0].id);
    setSelectedMemberId(p.members[0]?.id || '');
  };

  const effectiveNodes = useMemo(() => {
    if (movingLoadPos === null) return nodes;
    const xs = nodes.map((n) => n.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const truckX = minX + (movingLoadPos / 100) * (maxX - minX);
    const bottomNodes = nodes
      .filter((n) => Math.abs(n.y - Math.min(...nodes.map((k) => k.y))) < 0.5)
      .sort((a, b) => Math.abs(a.x - truckX) - Math.abs(b.x - truckX));
    const targetId = bottomNodes[0]?.id;
    return nodes.map((n) => (n.id === targetId ? { ...n, fy: n.fy - movingLoadKn } : n));
  }, [nodes, movingLoadPos, movingLoadKn]);

  useEffect(() => {
    let cancelled = false;
    const runSolve = async () => {
      try {
        setError(null);
        const res = await postApi<
          { nodes: TrussNode[]; members: TrussMember[]; e_gpa: number; yield_mpa: number },
          TrussSolveResponse
        >('/truss/solve', {
          nodes: effectiveNodes,
          members,
          e_gpa: material.e_gpa,
          yield_mpa: material.yield_mpa,
        });
        if (!cancelled) setSolution(res);
      } catch (err) {
        // Try client fallback if backend unreachable; if structural instability, show error
        try {
          const fallback = solveTrussClientFallback(effectiveNodes, members, material.e_gpa, material.yield_mpa);
          if (!cancelled) setSolution(fallback);
        } catch (fErr) {
          if (!cancelled) {
            setSolution(null);
            setError(fErr instanceof Error ? fErr.message : String(err));
          }
        }
      }
    };
    runSolve();
    return () => {
      cancelled = true;
    };
  }, [effectiveNodes, members, material]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedMember = members.find((m) => m.id === selectedMemberId) || null;

  const updateNode = (id: string, patch: Partial<TrussNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  };

  const updateMember = (id: string, patch: Partial<TrussMember>) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const addJoint = () => {
    const nextNum = nodes.reduce((max, n) => Math.max(max, parseInt(n.id.replace(/\D/g, '') || '0', 10)), 0) + 1;
    const id = `N${nextNum}`;
    setNodes((prev) => [...prev, { id, x: newNodeX, y: newNodeY, support: 'free', fx: 0, fy: 0 }]);
    setSelectedNodeId(id);
  };

  const removeJoint = (id: string) => {
    if (nodes.length <= 2) return;
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setMembers((prev) => prev.filter((m) => m.start !== id && m.end !== id));
    if (selectedNodeId === id) setSelectedNodeId(nodes.find((n) => n.id !== id)?.id || '');
  };

  const addMember = () => {
    if (newMemStart === newMemEnd) return;
    const exists = members.some(
      (m) => (m.start === newMemStart && m.end === newMemEnd) || (m.start === newMemEnd && m.end === newMemStart)
    );
    if (exists) return;
    const nextNum = members.reduce((max, m) => Math.max(max, parseInt(m.id.replace(/\D/g, '') || '0', 10)), 0) + 1;
    const id = `M${nextNum}`;
    setMembers((prev) => [...prev, { id, start: newMemStart, end: newMemEnd, area_cm2: newMemArea }]);
    setSelectedMemberId(id);
  };

  const removeMember = (id: string) => {
    if (members.length <= 1) return;
    setMembers((prev) => prev.filter((m) => m.id !== id));
    if (selectedMemberId === id) setSelectedMemberId(members.find((m) => m.id !== id)?.id || '');
  };

  const scaleGeometry = (factor: number) => {
    setNodes((prev) => prev.map((n) => ({ ...n, x: Number((n.x * factor).toFixed(2)), y: Number((n.y * factor).toFixed(2)) })));
  };

  // SVG Coordinate projection
  const svgBounds = useMemo(() => {
    const xs = nodes.map((n) => n.x);
    const ys = nodes.map((n) => n.y);
    const minX = Math.min(...xs, 0) - 2;
    const maxX = Math.max(...xs, 10) + 2;
    const minY = Math.min(...ys, 0) - 2;
    const maxY = Math.max(...ys, 4) + 2;
    return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
  }, [nodes]);

  const toSvg = (x: number, y: number) => {
    const W = 800;
    const H = 420;
    const pad = 44;
    const scale = Math.min((W - 2 * pad) / svgBounds.width, (H - 2 * pad) / svgBounds.height);
    const sx = pad + (x - svgBounds.minX) * scale + ((W - 2 * pad - svgBounds.width * scale) / 2);
    const sy = H - pad - (y - svgBounds.minY) * scale - ((H - 2 * pad - svgBounds.height * scale) / 2);
    return { x: sx, y: sy, scale };
  };

  const nodeResMap = useMemo(() => new Map(solution?.nodes.map((n) => [n.id, n])), [solution]);
  const memberResMap = useMemo(() => new Map(solution?.members.map((m) => [m.id, m])), [solution]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Toolbar */}
      <div className="eng-card" style={{ padding: '14px 18px', display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 3 }}>
              TRUSS CONFIGURATION
            </label>
            <select
              className="eng-input"
              style={{ width: 230 }}
              value={presetId}
              onChange={(e) => loadPreset(e.target.value)}
            >
              {TRUSS_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 3 }}>
              MATERIAL (E = {material.e_gpa} GPa)
            </label>
            <select
              className="eng-input"
              style={{ width: 220 }}
              value={materialId}
              onChange={(e) => setMaterialId(e.target.value)}
            >
              {MATERIAL_PRESETS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 3 }}>
              MOVING TRUCK LOAD ({movingLoadPos === null ? 'OFF' : `${movingLoadKn} kN @ ${movingLoadPos}%`})
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                className={`eng-btn ${movingLoadPos !== null ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
                style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                onClick={() => setMovingLoadPos((p) => (p === null ? 50 : null))}
              >
                {movingLoadPos === null ? 'Enable' : 'Active'}
              </button>
              {movingLoadPos !== null && (
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={movingLoadPos}
                  onChange={(e) => setMovingLoadPos(Number(e.target.value))}
                  style={{ width: 110 }}
                />
              )}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 3 }}>
              DEFORM SCALE ({deformScale}×)
            </label>
            <input
              type="range"
              min={1}
              max={200}
              value={deformScale}
              onChange={(e) => setDeformScale(Number(e.target.value))}
              style={{ width: 130 }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            className={`eng-btn ${viewMode === '2d' ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
            onClick={() => setViewMode('2d')}
          >
            <Eye size={15} /> 2D Blueprint
          </button>
          <button
            className={`eng-btn ${viewMode === '3d' ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
            onClick={() => setViewMode('3d')}
          >
            <Box size={15} /> 3D Twin-Truss
          </button>
          <button className="eng-btn eng-btn-ghost" onClick={() => loadPreset(presetId)} title="Reset preset">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {/* KPI Summary Bar */}
      <div className="grid-4">
        <div className="eng-card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>MAX NODAL DEFLECTION</div>
          <div className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--accent-cyan)', marginTop: 4 }}>
            {solution ? `${solution.max_displacement_mm} mm` : '—'}
          </div>
        </div>
        <div className="eng-card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>MAX AXIAL STRESS</div>
          <div className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--accent-blue)', marginTop: 4 }}>
            {solution ? `${solution.max_stress_mpa} MPa` : '—'}
          </div>
        </div>
        <div className="eng-card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>SAFETY FACTOR (σy = {material.yield_mpa} MPa)</div>
          <div
            className="font-mono"
            style={{
              fontSize: '1.3rem',
              fontWeight: 700,
              color:
                solution && solution.safety_factor < 1.2
                  ? 'var(--accent-rose)'
                  : solution && solution.safety_factor < 2.0
                    ? 'var(--accent-amber)'
                    : 'var(--accent-emerald)',
              marginTop: 4,
            }}
          >
            {solution ? `${solution.safety_factor}×` : '—'}
          </div>
        </div>
        <div className="eng-card" style={{ padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>SYSTEM DOFs / MEMBERS</div>
          <div className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
            {nodes.length * 2} DOF / {members.length} Bars
          </div>
        </div>
      </div>

      {error && (
        <div
          className="eng-card"
          style={{
            padding: '12px 16px',
            borderColor: 'rgba(244, 63, 94, 0.5)',
            background: 'rgba(244, 63, 94, 0.1)',
            color: '#fda4af',
            fontSize: '0.88rem',
          }}
        >
          <strong>Solver Notice:</strong> {error}
        </div>
      )}

      {/* Main Viewport + Control Sidebar */}
      <div className="sim-layout">
        <div className="eng-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: '0.78rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 4, background: '#22d3ee', borderRadius: 2 }} /> Tension (+)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 4, background: '#f43f5e', borderRadius: 2 }} /> Compression (−)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 4, background: '#64748b', borderRadius: 2 }} /> Zero-Force
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 12, height: 2, borderTop: '2px dashed #94a3b8' }} /> Undeformed
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="eng-btn eng-btn-ghost" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => scaleGeometry(0.9)}>
                Span −10%
              </button>
              <button className="eng-btn eng-btn-ghost" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => scaleGeometry(1.1)}>
                Span +10%
              </button>
            </div>
          </div>

          {viewMode === '3d' ? (
            <Truss3DView
              nodes={effectiveNodes}
              members={members}
              solution={solution}
              deformScale={deformScale}
              selectedNodeId={selectedNodeId}
              selectedMemberId={selectedMemberId}
              onSelectNode={setSelectedNodeId}
              onSelectMember={setSelectedMemberId}
            />
          ) : (
            <svg
              viewBox="0 0 800 420"
              style={{
                width: '100%',
                height: 430,
                background: '#060a13',
                borderRadius: 10,
                border: '1px solid var(--border-subtle)',
              }}
            >
              {/* Undeformed ghost members */}
              {members.map((m) => {
                const n1 = nodes.find((n) => n.id === m.start);
                const n2 = nodes.find((n) => n.id === m.end);
                if (!n1 || !n2) return null;
                const p1 = toSvg(n1.x, n1.y);
                const p2 = toSvg(n2.x, n2.y);
                return (
                  <line
                    key={`ghost-${m.id}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="rgba(148,163,184,0.22)"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                  />
                );
              })}

              {/* Deformed members */}
              {members.map((m) => {
                const n1 = nodes.find((n) => n.id === m.start);
                const n2 = nodes.find((n) => n.id === m.end);
                if (!n1 || !n2) return null;
                const d1 = nodeResMap.get(n1.id);
                const d2 = nodeResMap.get(n2.id);
                const p1 = toSvg(
                  n1.x + ((d1?.ux_mm || 0) / 1000) * deformScale,
                  n1.y + ((d1?.uy_mm || 0) / 1000) * deformScale
                );
                const p2 = toSvg(
                  n2.x + ((d2?.ux_mm || 0) / 1000) * deformScale,
                  n2.y + ((d2?.uy_mm || 0) / 1000) * deformScale
                );
                const mr = memberResMap.get(m.id);
                const stroke =
                  mr?.state === 'tension' ? '#22d3ee' : mr?.state === 'compression' ? '#f43f5e' : '#64748b';
                const isSelected = m.id === selectedMemberId;
                const mx = (p1.x + p2.x) / 2;
                const my = (p1.y + p2.y) / 2;

                return (
                  <g key={m.id} onClick={() => setSelectedMemberId(m.id)} style={{ cursor: 'pointer' }}>
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={stroke}
                      strokeWidth={isSelected ? 7 : Math.max(3, Math.min(7, m.area_cm2 / 7))}
                      strokeLinecap="round"
                      opacity={0.92}
                    />
                    {mr && (
                      <g transform={`translate(${mx}, ${my})`}>
                        <rect x={-26} y={-10} width={52} height={18} rx={4} fill="rgba(7,11,20,0.85)" stroke={stroke} strokeWidth={0.8} />
                        <text
                          x={0}
                          y={3}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize={10}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {mr.force_kn > 0 ? `+${mr.force_kn.toFixed(1)}` : mr.force_kn.toFixed(1)}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Nodes, Supports & Load Vectors */}
              {nodes.map((n) => {
                const dn = nodeResMap.get(n.id);
                const p = toSvg(
                  n.x + ((dn?.ux_mm || 0) / 1000) * deformScale,
                  n.y + ((dn?.uy_mm || 0) / 1000) * deformScale
                );
                const isSelected = n.id === selectedNodeId;

                return (
                  <g key={n.id} onClick={() => setSelectedNodeId(n.id)} style={{ cursor: 'pointer' }}>
                    {/* Support glyph */}
                    {n.support === 'pin' && (
                      <polygon
                        points={`${p.x},${p.y + 6} ${p.x - 10},${p.y + 22} ${p.x + 10},${p.y + 22}`}
                        fill="rgba(245, 158, 11, 0.25)"
                        stroke="#f59e0b"
                        strokeWidth={1.6}
                      />
                    )}
                    {n.support === 'roller_y' && (
                      <g>
                        <circle cx={p.x - 5} cy={p.y + 14} r={5} fill="rgba(245,158,11,0.25)" stroke="#f59e0b" strokeWidth={1.5} />
                        <circle cx={p.x + 5} cy={p.y + 14} r={5} fill="rgba(245,158,11,0.25)" stroke="#f59e0b" strokeWidth={1.5} />
                      </g>
                    )}
                    {n.support === 'roller_x' && (
                      <circle cx={p.x - 14} cy={p.y} r={5} fill="rgba(245,158,11,0.25)" stroke="#f59e0b" strokeWidth={1.5} />
                    )}

                    {/* Vertical Load Arrow */}
                    {Math.abs(n.fy) > 0.1 && (
                      <g>
                        <line
                          x1={p.x}
                          y1={n.fy < 0 ? p.y - 44 : p.y + 44}
                          x2={p.x}
                          y2={n.fy < 0 ? p.y - 9 : p.y + 9}
                          stroke="#38bdf8"
                          strokeWidth={2.4}
                        />
                        <text
                          x={p.x + 6}
                          y={n.fy < 0 ? p.y - 32 : p.y + 38}
                          fill="#38bdf8"
                          fontSize={10}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {n.fy}kN
                        </text>
                      </g>
                    )}

                    {/* Horizontal Load Arrow */}
                    {Math.abs(n.fx) > 0.1 && (
                      <g>
                        <line
                          x1={n.fx > 0 ? p.x - 42 : p.x + 42}
                          y1={p.y}
                          x2={n.fx > 0 ? p.x - 9 : p.x + 9}
                          y2={p.y}
                          stroke="#a855f7"
                          strokeWidth={2.4}
                        />
                        <text
                          x={n.fx > 0 ? p.x - 42 : p.x + 12}
                          y={p.y - 8}
                          fill="#c084fc"
                          fontSize={10}
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {n.fx}kN
                        </text>
                      </g>
                    )}

                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isSelected ? 9 : 6.5}
                      fill={isSelected ? '#22d3ee' : '#0f172a'}
                      stroke={isSelected ? '#ffffff' : '#38bdf8'}
                      strokeWidth={2.2}
                    />
                    <text
                      x={p.x}
                      y={p.y - 12}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize={11}
                      fontWeight={600}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {n.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Right Interactive Editor Panel */}
        <div className="eng-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Selected Joint Editor */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span className="font-display" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                Joint Editor ({selectedNode?.id || 'None'})
              </span>
              {selectedNode && nodes.length > 2 && (
                <button className="eng-btn eng-btn-danger" style={{ padding: '4px 8px', fontSize: '0.72rem' }} onClick={() => removeJoint(selectedNode.id)}>
                  <Trash2 size={13} /> Delete
                </button>
              )}
            </div>

            {selectedNode && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>X (m)</label>
                  <input
                    type="number"
                    step="0.5"
                    className="eng-input"
                    value={selectedNode.x}
                    onChange={(e) => updateNode(selectedNode.id, { x: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Y (m)</label>
                  <input
                    type="number"
                    step="0.5"
                    className="eng-input"
                    value={selectedNode.y}
                    onChange={(e) => updateNode(selectedNode.id, { y: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Load Fx (kN)</label>
                  <input
                    type="number"
                    step="5"
                    className="eng-input"
                    value={selectedNode.fx}
                    onChange={(e) => updateNode(selectedNode.id, { fx: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Load Fy (kN)</label>
                  <input
                    type="number"
                    step="5"
                    className="eng-input"
                    value={selectedNode.fy}
                    onChange={(e) => updateNode(selectedNode.id, { fy: Number(e.target.value) })}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Support Boundary</label>
                  <select
                    className="eng-input"
                    value={selectedNode.support}
                    onChange={(e) => updateNode(selectedNode.id, { support: e.target.value as SupportType })}
                  >
                    <option value="free">Free Joint</option>
                    <option value="pin">Pin Support (Ux=0, Uy=0)</option>
                    <option value="roller_y">Horizontal Roller (Uy=0)</option>
                    <option value="roller_x">Vertical Roller (Ux=0)</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: 0 }} />

          {/* Selected Member Editor */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span className="font-display" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                Member Editor ({selectedMember?.id || 'None'})
              </span>
              {selectedMember && members.length > 1 && (
                <button className="eng-btn eng-btn-danger" style={{ padding: '4px 8px', fontSize: '0.72rem' }} onClick={() => removeMember(selectedMember.id)}>
                  <Trash2 size={13} /> Delete
                </button>
              )}
            </div>
            {selectedMember && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  <span>
                    {selectedMember.start} → {selectedMember.end}
                  </span>
                  <span className="font-mono">A = {selectedMember.area_cm2} cm²</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={1}
                  value={selectedMember.area_cm2}
                  onChange={(e) => updateMember(selectedMember.id, { area_cm2: Number(e.target.value) })}
                />
              </div>
            )}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-subtle)', margin: 0 }} />

          {/* Add Joint & Add Member */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="font-display" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
              Add Joint / Member
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 6 }}>
              <input type="number" className="eng-input" value={newNodeX} onChange={(e) => setNewNodeX(Number(e.target.value))} placeholder="X" />
              <input type="number" className="eng-input" value={newNodeY} onChange={(e) => setNewNodeY(Number(e.target.value))} placeholder="Y" />
              <button className="eng-btn eng-btn-ghost" onClick={addJoint} title="Add Joint">
                <Plus size={15} /> Joint
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 72px auto', gap: 6 }}>
              <select className="eng-input" value={newMemStart} onChange={(e) => setNewMemStart(e.target.value)}>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.id}
                  </option>
                ))}
              </select>
              <select className="eng-input" value={newMemEnd} onChange={(e) => setNewMemEnd(e.target.value)}>
                {nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.id}
                  </option>
                ))}
              </select>
              <input type="number" className="eng-input" value={newMemArea} onChange={(e) => setNewMemArea(Number(e.target.value))} title="Area cm²" />
              <button className="eng-btn eng-btn-primary" onClick={addMember} title="Add Member">
                <Plus size={15} /> Bar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Engineering Inspector: Member Forces, Nodal Reactions, [K]{u}={F} */}
      {solution && (
        <div className="eng-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            <button
              className={`eng-btn ${inspectorTab === 'members' ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
              onClick={() => setInspectorTab('members')}
            >
              <Layers size={15} /> Member Forces &amp; Stresses
            </button>
            <button
              className={`eng-btn ${inspectorTab === 'nodes' ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
              onClick={() => setInspectorTab('nodes')}
            >
              Nodal Displacements &amp; Reactions
            </button>
            <button
              className={`eng-btn ${inspectorTab === 'matrix' ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
              onClick={() => setInspectorTab('matrix')}
            >
              Global Stiffness [K]{'{u}'} = {'{F}'}
            </button>
          </div>

          {inspectorTab === 'members' && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }} className="font-mono">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Member</th>
                    <th style={{ padding: '8px 10px' }}>Span</th>
                    <th style={{ padding: '8px 10px' }}>Length (m)</th>
                    <th style={{ padding: '8px 10px' }}>Area (cm²)</th>
                    <th style={{ padding: '8px 10px' }}>Axial Force (kN)</th>
                    <th style={{ padding: '8px 10px' }}>Stress (MPa)</th>
                    <th style={{ padding: '8px 10px' }}>State</th>
                  </tr>
                </thead>
                <tbody>
                  {solution.members.map((m) => (
                    <tr
                      key={m.id}
                      onClick={() => setSelectedMemberId(m.id)}
                      style={{
                        borderBottom: '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                        background: m.id === selectedMemberId ? 'rgba(34, 211, 238, 0.08)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '7px 10px', fontWeight: 600 }}>{m.id}</td>
                      <td style={{ padding: '7px 10px' }}>
                        {m.start} → {m.end}
                      </td>
                      <td style={{ padding: '7px 10px' }}>{m.length_m}</td>
                      <td style={{ padding: '7px 10px' }}>{m.area_cm2}</td>
                      <td style={{ padding: '7px 10px', color: m.state === 'tension' ? '#22d3ee' : m.state === 'compression' ? '#f43f5e' : '#94a3b8' }}>
                        {m.force_kn > 0 ? `+${m.force_kn}` : m.force_kn}
                      </td>
                      <td style={{ padding: '7px 10px' }}>{m.stress_mpa}</td>
                      <td style={{ padding: '7px 10px', textTransform: 'uppercase', fontSize: '0.72rem' }}>{m.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {inspectorTab === 'nodes' && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }} className="font-mono">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '8px 10px' }}>Joint</th>
                    <th style={{ padding: '8px 10px' }}>ux (mm)</th>
                    <th style={{ padding: '8px 10px' }}>uy (mm)</th>
                    <th style={{ padding: '8px 10px' }}>Reaction Rx (kN)</th>
                    <th style={{ padding: '8px 10px' }}>Reaction Ry (kN)</th>
                  </tr>
                </thead>
                <tbody>
                  {solution.nodes.map((n) => (
                    <tr key={n.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '7px 10px', fontWeight: 600 }}>{n.id}</td>
                      <td style={{ padding: '7px 10px', color: 'var(--accent-cyan)' }}>{n.ux_mm}</td>
                      <td style={{ padding: '7px 10px', color: 'var(--accent-cyan)' }}>{n.uy_mm}</td>
                      <td style={{ padding: '7px 10px', color: 'var(--accent-amber)' }}>{n.rx_kn}</td>
                      <td style={{ padding: '7px 10px', color: 'var(--accent-amber)' }}>{n.ry_kn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {inspectorTab === 'matrix' && (
            <div style={{ overflowX: 'auto' }}>
              <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Global Stiffness Matrix <strong>[K]</strong> in MN/m ({solution.stiffness_matrix_mn_m.length}×
                {solution.stiffness_matrix_mn_m.length}). Condition Number: <span className="font-mono">{solution.condition_number}</span>
              </p>
              <table style={{ borderCollapse: 'collapse', fontSize: '0.72rem' }} className="font-mono">
                <tbody>
                  {solution.stiffness_matrix_mn_m.slice(0, 12).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.slice(0, 12).map((val, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: '4px 7px',
                            border: '1px solid var(--border-subtle)',
                            textAlign: 'right',
                            color: Math.abs(val) > 0.001 ? 'var(--text-primary)' : 'var(--text-muted)',
                            background: rIdx === cIdx ? 'rgba(34,211,238,0.08)' : 'transparent',
                          }}
                        >
                          {val.toFixed(1)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

