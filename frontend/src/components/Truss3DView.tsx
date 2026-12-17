import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw, Play, Pause, RefreshCw } from 'lucide-react';
import { TrussMember, TrussNode, TrussSolveResponse } from '../types';

interface Truss3DViewProps {
  nodes: TrussNode[];
  members: TrussMember[];
  solution: TrussSolveResponse | null;
  deformScale: number;
  selectedNodeId?: string;
  selectedMemberId?: string;
  onSelectNode?: (id: string) => void;
  onSelectMember?: (id: string) => void;
}

export const Truss3DView: React.FC<Truss3DViewProps> = ({
  nodes,
  members,
  solution,
  deformScale,
  selectedNodeId,
  selectedMemberId,
  onSelectNode,
  onSelectMember,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [animateLoad, setAnimateLoad] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const animateRef = useRef(animateLoad);
  animateRef.current = animateLoad;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 440;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 250);
    const xs = nodes.map((n) => n.x);
    const ys = nodes.map((n) => n.y);
    const minX = xs.length ? Math.min(...xs) : 0;
    const maxX = xs.length ? Math.max(...xs) : 16;
    const minY = ys.length ? Math.min(...ys) : 0;
    const maxY = ys.length ? Math.max(...ys) : 4;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const span = Math.max(8, maxX - minX || 12);

    let theta = 0.52;
    let phi = 1.12;
    let radius = span * 1.38;

    const updateCamera = () => {
      camera.position.set(
        cx + radius * Math.sin(phi) * Math.sin(theta),
        cy + radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(cx, cy, 0);
    };
    updateCamera();

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const keyLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    keyLight.position.set(cx + 12, cy + 18, 16);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x3b82f6, 0.6);
    rimLight.position.set(cx - 12, -4, -14);
    scene.add(rimLight);

    // Grid & Ground Plane
    const grid = new THREE.GridHelper(48, 48, 0x1e3a5f, 0x0e1c30);
    grid.position.set(cx, minY - 1.1, 0);
    scene.add(grid);

    const bridgeHalfWidth = 1.9;

    // Roadway deck slab along bottom chord (minY)
    const deckGeo = new THREE.BoxGeometry(Math.max(2, maxX - minX + 1.2), 0.14, bridgeHalfWidth * 2 + 0.5);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.72,
      metalness: 0.25,
      roughness: 0.7,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(cx, minY - 0.14, 0);
    scene.add(deck);

    const nodeDisp = new Map<string, { ux: number; uy: number }>();
    solution?.nodes.forEach((nr) => {
      nodeDisp.set(nr.id, { ux: (nr.ux_mm / 1000) * deformScale, uy: (nr.uy_mm / 1000) * deformScale });
    });
    const nodeResMap = new Map(solution?.nodes.map((nr) => [nr.id, nr]));
    const memberResMap = new Map(solution?.members.map((mr) => [mr.id, mr]));

    const interactables: THREE.Object3D[] = [];

    // Dynamic objects updated per frame for load oscillation
    const nodeMeshes: {
      node: TrussNode;
      spheres: THREE.Mesh[];
      crossBeam: THREE.Mesh;
      basePos: THREE.Vector3;
      disp: { ux: number; uy: number };
      arrowGroup?: THREE.Group;
    }[] = [];

    const memberMeshes: {
      member: TrussMember;
      cyls: THREE.Mesh[];
      startId: string;
      endId: string;
    }[] = [];

    // Build concrete support piers for pin/roller supports
    nodes.forEach((n) => {
      if (n.support !== 'free') {
        [-bridgeHalfWidth, bridgeHalfWidth].forEach((zOff) => {
          const pierGeo = new THREE.CylinderGeometry(0.22, 0.34, 1.0, 8);
          const pierMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.2, roughness: 0.85 });
          const pier = new THREE.Mesh(pierGeo, pierMat);
          pier.position.set(n.x, n.y - 0.58, zOff);
          scene.add(pier);
        });
      }
    });

    // Build nodes + cross-beams + force arrows
    nodes.forEach((n) => {
      const disp = nodeDisp.get(n.id) || { ux: 0, uy: 0 };
      const isSelected = n.id === selectedNodeId;
      const spheres: THREE.Mesh[] = [];
      const nr = nodeResMap.get(n.id);

      [-bridgeHalfWidth, bridgeHalfWidth].forEach((zOff) => {
        const geo = new THREE.SphereGeometry(isSelected ? 0.22 : 0.16, 16, 16);
        const mat = new THREE.MeshStandardMaterial({
          color: isSelected ? 0xffffff : n.support === 'free' ? 0x38bdf8 : 0xf59e0b,
          emissive: isSelected ? 0x22d3ee : 0x000000,
          emissiveIntensity: 0.6,
          metalness: 0.4,
          roughness: 0.25,
        });
        const sphere = new THREE.Mesh(geo, mat);
        sphere.position.set(n.x, n.y, zOff);
        sphere.userData = {
          kind: 'node',
          id: n.id,
          label: `Joint ${n.id} | u=(${nr?.ux_mm ?? 0}, ${nr?.uy_mm ?? 0}) mm | F=(${n.fx}, ${n.fy}) kN`,
        };
        scene.add(sphere);
        spheres.push(sphere);
        interactables.push(sphere);
      });

      const crossGeo = new THREE.CylinderGeometry(0.055, 0.055, bridgeHalfWidth * 2, 10);
      const crossMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
      const crossBeam = new THREE.Mesh(crossGeo, crossMat);
      crossBeam.rotation.x = Math.PI / 2;
      crossBeam.position.set(n.x, n.y, 0);
      scene.add(crossBeam);

      // 3D Load Vector Arrow if Fx or Fy != 0
      let arrowGroup: THREE.Group | undefined;
      if (Math.abs(n.fy) > 0.1 || Math.abs(n.fx) > 0.1) {
        arrowGroup = new THREE.Group();
        const dir = new THREE.Vector3(n.fx, n.fy, 0).normalize();
        const arrowLen = Math.min(2.2, Math.max(0.9, Math.hypot(n.fx, n.fy) / 50));
        const arrow = new THREE.ArrowHelper(dir, dir.clone().multiplyScalar(-arrowLen - 0.2), arrowLen, 0x38bdf8, 0.32, 0.18);
        arrowGroup.add(arrow);
        arrowGroup.position.set(n.x, n.y, 0);
        scene.add(arrowGroup);
      }

      nodeMeshes.push({
        node: n,
        spheres,
        crossBeam,
        basePos: new THREE.Vector3(n.x, n.y, 0),
        disp,
        arrowGroup,
      });
    });

    // Build members
    members.forEach((m) => {
      const res = memberResMap.get(m.id);
      const isSelected = m.id === selectedMemberId;
      let color = 0x64748b;
      if (res?.state === 'tension') color = 0x22d3ee;
      if (res?.state === 'compression') color = 0xf43f5e;
      const r = Math.min(0.14, Math.max(0.055, Math.sqrt(m.area_cm2) * 0.015));

      const cyls: THREE.Mesh[] = [];
      [-bridgeHalfWidth, bridgeHalfWidth].forEach(() => {
        const geo = new THREE.CylinderGeometry(r, r, 1, 12);
        const mat = new THREE.MeshStandardMaterial({
          color,
          emissive: isSelected ? color : 0x000000,
          emissiveIntensity: isSelected ? 0.55 : 0,
          metalness: 0.45,
          roughness: 0.3,
        });
        const cyl = new THREE.Mesh(geo, mat);
        cyl.userData = {
          kind: 'member',
          id: m.id,
          label: `Member ${m.id} (${m.start}→${m.end}) | Force: ${res ? res.force_kn : 0} kN (${res?.state ?? '—'}) | Stress: ${res?.stress_mpa ?? 0} MPa`,
        };
        scene.add(cyl);
        cyls.push(cyl);
        interactables.push(cyl);
      });

      memberMeshes.push({ member: m, cyls, startId: m.start, endId: m.end });
    });

    // Raycaster for hover + click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
        theta -= dx * 0.008;
        phi = Math.max(0.22, Math.min(Math.PI - 0.22, phi - dy * 0.008));
        lastX = e.clientX;
        lastY = e.clientY;
        updateCamera();
        return;
      }
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        setHoverInfo(ud.label || null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoverInfo(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onUp = (e: PointerEvent) => {
      if (dragging && !moved) {
        updatePointer(e);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(interactables, false);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud.kind === 'node' && onSelectNode) onSelectNode(ud.id);
          if (ud.kind === 'member' && onSelectMember) onSelectMember(ud.id);
        }
      }
      dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(4, Math.min(48, radius + e.deltaY * 0.02));
      updateCamera();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const upVec = new THREE.Vector3(0, 1, 0);
    const currentPos = new Map<string, THREE.Vector3>();
    let t = 0;
    let animId = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      t += 0.04;
      const factor = animateRef.current ? 0.55 + 0.45 * Math.sin(t) : 1.0;

      if (autoRotateRef.current && !dragging) {
        theta += 0.004;
        updateCamera();
      }

      nodeMeshes.forEach((nm) => {
        const px = nm.basePos.x + nm.disp.ux * factor;
        const py = nm.basePos.y + nm.disp.uy * factor;
        currentPos.set(nm.node.id, new THREE.Vector3(px, py, 0));
        nm.spheres[0].position.set(px, py, -bridgeHalfWidth);
        nm.spheres[1].position.set(px, py, bridgeHalfWidth);
        nm.crossBeam.position.set(px, py, 0);
        if (nm.arrowGroup) nm.arrowGroup.position.set(px, py, 0);
      });

      memberMeshes.forEach((mm) => {
        const p1 = currentPos.get(mm.startId);
        const p2 = currentPos.get(mm.endId);
        if (!p1 || !p2) return;
        const dir = new THREE.Vector3().subVectors(p2, p1);
        const len = dir.length();
        if (len < 1e-4) return;
        const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir.clone().normalize());

        [-bridgeHalfWidth, bridgeHalfWidth].forEach((zOff, idx) => {
          const cyl = mm.cyls[idx];
          cyl.position.set((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, zOff);
          cyl.scale.set(1, len, 1);
          cyl.quaternion.copy(quat);
        });
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      renderer.dispose();
    };
  }, [nodes, members, solution, deformScale, selectedNodeId, selectedMemberId, resetTick]);

  return (
    <div style={{ position: 'relative', width: '100%', height: 450, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

      {/* Top-right 3D controls */}
      <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', gap: 6 }}>
        <button
          className={`eng-btn ${animateLoad ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
          style={{ padding: '5px 10px', fontSize: '0.73rem' }}
          onClick={() => setAnimateLoad((v) => !v)}
        >
          {animateLoad ? <Pause size={13} /> : <Play size={13} />} {animateLoad ? 'Live Pulse' : 'Static'}
        </button>
        <button
          className={`eng-btn ${autoRotate ? 'eng-btn-primary' : 'eng-btn-ghost'}`}
          style={{ padding: '5px 10px', fontSize: '0.73rem' }}
          onClick={() => setAutoRotate((v) => !v)}
        >
          <RefreshCw size={13} /> Orbit
        </button>
        <button
          className="eng-btn eng-btn-ghost"
          style={{ padding: '5px 9px', fontSize: '0.73rem' }}
          onClick={() => setResetTick((v) => v + 1)}
          title="Reset 3D Camera"
        >
          <RotateCcw size={13} />
        </button>
      </div>

      {/* Hover / Interaction HUD */}
      <div
        className="font-mono"
        style={{
          position: 'absolute',
          bottom: 10,
          left: 12,
          right: 12,
          fontSize: '0.73rem',
          padding: '6px 12px',
          borderRadius: 8,
          background: 'rgba(7, 11, 20, 0.85)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          color: hoverInfo ? '#22d3ee' : '#94a3b8',
          pointerEvents: 'none',
        }}
      >
        {hoverInfo || 'Hover or click any 3D joint/member to inspect & edit • Drag to orbit • Scroll to zoom'}
      </div>
    </div>
  );
};
