import { TrussMember, TrussNode } from '../types';

export interface MaterialPreset {
  id: string;
  name: string;
  e_gpa: number;
  yield_mpa: number;
  density_kg_m3: number;
}

export const MATERIAL_PRESETS: MaterialPreset[] = [
  { id: 'steel_a36', name: 'Structural Steel (ASTM A36)', e_gpa: 200, yield_mpa: 250, density_kg_m3: 7850 },
  { id: 'steel_s355', name: 'High-Strength Steel (S355)', e_gpa: 210, yield_mpa: 355, density_kg_m3: 7850 },
  { id: 'aluminum', name: 'Aluminum Alloy (6061-T6)', e_gpa: 69, yield_mpa: 276, density_kg_m3: 2700 },
  { id: 'timber', name: 'Glulam Timber (GL28h)', e_gpa: 12.6, yield_mpa: 28, density_kg_m3: 480 },
];

export interface TrussPreset {
  id: string;
  name: string;
  subtitle: string;
  nodes: TrussNode[];
  members: TrussMember[];
}

export const TRUSS_PRESETS: TrussPreset[] = [
  {
    id: 'pratt',
    name: 'Pratt Bridge Truss (4-Bay)',
    subtitle: 'Diagonals in tension under gravity loads — classic highway/rail span',
    nodes: [
      { id: 'N1', x: 0, y: 0, support: 'pin', fx: 0, fy: 0 },
      { id: 'N2', x: 4, y: 0, support: 'free', fx: 0, fy: -60 },
      { id: 'N3', x: 8, y: 0, support: 'free', fx: 15, fy: -100 },
      { id: 'N4', x: 12, y: 0, support: 'free', fx: 0, fy: -60 },
      { id: 'N5', x: 16, y: 0, support: 'roller_y', fx: 0, fy: 0 },
      { id: 'N6', x: 4, y: 3.5, support: 'free', fx: 0, fy: 0 },
      { id: 'N7', x: 8, y: 3.5, support: 'free', fx: 0, fy: 0 },
      { id: 'N8', x: 12, y: 3.5, support: 'free', fx: 0, fy: 0 },
    ],
    members: [
      { id: 'M1', start: 'N1', end: 'N2', area_cm2: 30 },
      { id: 'M2', start: 'N2', end: 'N3', area_cm2: 30 },
      { id: 'M3', start: 'N3', end: 'N4', area_cm2: 30 },
      { id: 'M4', start: 'N4', end: 'N5', area_cm2: 30 },
      { id: 'M5', start: 'N6', end: 'N7', area_cm2: 35 },
      { id: 'M6', start: 'N7', end: 'N8', area_cm2: 35 },
      { id: 'M7', start: 'N1', end: 'N6', area_cm2: 32 },
      { id: 'M8', start: 'N2', end: 'N6', area_cm2: 20 },
      { id: 'M9', start: 'N3', end: 'N7', area_cm2: 20 },
      { id: 'M10', start: 'N4', end: 'N8', area_cm2: 20 },
      { id: 'M11', start: 'N5', end: 'N8', area_cm2: 32 },
      { id: 'M12', start: 'N6', end: 'N3', area_cm2: 24 },
      { id: 'M13', start: 'N8', end: 'N3', area_cm2: 24 },
    ],
  },
  {
    id: 'warren',
    name: 'Warren Truss (Equilateral)',
    subtitle: 'Alternating compression & tension diagonals without verticals',
    nodes: [
      { id: 'N1', x: 0, y: 0, support: 'pin', fx: 0, fy: 0 },
      { id: 'N2', x: 4, y: 0, support: 'free', fx: 0, fy: -75 },
      { id: 'N3', x: 8, y: 0, support: 'free', fx: 0, fy: -90 },
      { id: 'N4', x: 12, y: 0, support: 'free', fx: 0, fy: -75 },
      { id: 'N5', x: 16, y: 0, support: 'roller_y', fx: 0, fy: 0 },
      { id: 'N6', x: 2, y: 3.46, support: 'free', fx: 10, fy: 0 },
      { id: 'N7', x: 6, y: 3.46, support: 'free', fx: 0, fy: 0 },
      { id: 'N8', x: 10, y: 3.46, support: 'free', fx: 0, fy: 0 },
      { id: 'N9', x: 14, y: 3.46, support: 'free', fx: 0, fy: 0 },
    ],
    members: [
      { id: 'M1', start: 'N1', end: 'N2', area_cm2: 28 },
      { id: 'M2', start: 'N2', end: 'N3', area_cm2: 28 },
      { id: 'M3', start: 'N3', end: 'N4', area_cm2: 28 },
      { id: 'M4', start: 'N4', end: 'N5', area_cm2: 28 },
      { id: 'M5', start: 'N6', end: 'N7', area_cm2: 32 },
      { id: 'M6', start: 'N7', end: 'N8', area_cm2: 32 },
      { id: 'M7', start: 'N8', end: 'N9', area_cm2: 32 },
      { id: 'M8', start: 'N1', end: 'N6', area_cm2: 26 },
      { id: 'M9', start: 'N6', end: 'N2', area_cm2: 24 },
      { id: 'M10', start: 'N2', end: 'N7', area_cm2: 24 },
      { id: 'M11', start: 'N7', end: 'N3', area_cm2: 24 },
      { id: 'M12', start: 'N3', end: 'N8', area_cm2: 24 },
      { id: 'M13', start: 'N8', end: 'N4', area_cm2: 24 },
      { id: 'M14', start: 'N4', end: 'N9', area_cm2: 24 },
      { id: 'M15', start: 'N9', end: 'N5', area_cm2: 26 },
    ],
  },
  {
    id: 'howe',
    name: 'Howe Truss (Roof / Bridge)',
    subtitle: 'Diagonals slope toward center — diagonals in compression under gravity',
    nodes: [
      { id: 'N1', x: 0, y: 0, support: 'pin', fx: 0, fy: 0 },
      { id: 'N2', x: 4, y: 0, support: 'free', fx: 0, fy: -50 },
      { id: 'N3', x: 8, y: 0, support: 'free', fx: 0, fy: -80 },
      { id: 'N4', x: 12, y: 0, support: 'free', fx: 0, fy: -50 },
      { id: 'N5', x: 16, y: 0, support: 'roller_y', fx: 0, fy: 0 },
      { id: 'N6', x: 4, y: 3.0, support: 'free', fx: 0, fy: 0 },
      { id: 'N7', x: 8, y: 4.5, support: 'free', fx: 0, fy: -20 },
      { id: 'N8', x: 12, y: 3.0, support: 'free', fx: 0, fy: 0 },
    ],
    members: [
      { id: 'M1', start: 'N1', end: 'N2', area_cm2: 28 },
      { id: 'M2', start: 'N2', end: 'N3', area_cm2: 28 },
      { id: 'M3', start: 'N3', end: 'N4', area_cm2: 28 },
      { id: 'M4', start: 'N4', end: 'N5', area_cm2: 28 },
      { id: 'M5', start: 'N1', end: 'N6', area_cm2: 30 },
      { id: 'M6', start: 'N6', end: 'N7', area_cm2: 30 },
      { id: 'M7', start: 'N7', end: 'N8', area_cm2: 30 },
      { id: 'M8', start: 'N8', end: 'N5', area_cm2: 30 },
      { id: 'M9', start: 'N2', end: 'N6', area_cm2: 20 },
      { id: 'M10', start: 'N3', end: 'N7', area_cm2: 22 },
      { id: 'M11', start: 'N4', end: 'N8', area_cm2: 20 },
      { id: 'M12', start: 'N2', end: 'N7', area_cm2: 24 },
      { id: 'M13', start: 'N4', end: 'N7', area_cm2: 24 },
    ],
  },
  {
    id: 'cantilever',
    name: 'Cantilever Crane Truss',
    subtitle: 'Anchored on left wall with tip vertical & horizontal hoisting loads',
    nodes: [
      { id: 'N1', x: 0, y: 0, support: 'pin', fx: 0, fy: 0 },
      { id: 'N2', x: 0, y: 4, support: 'pin', fx: 0, fy: 0 },
      { id: 'N3', x: 4, y: 0, support: 'free', fx: 0, fy: -25 },
      { id: 'N4', x: 4, y: 3.5, support: 'free', fx: 0, fy: 0 },
      { id: 'N5', x: 8, y: 0, support: 'free', fx: 15, fy: -70 },
    ],
    members: [
      { id: 'M1', start: 'N1', end: 'N3', area_cm2: 32 },
      { id: 'M2', start: 'N2', end: 'N4', area_cm2: 32 },
      { id: 'M3', start: 'N2', end: 'N3', area_cm2: 25 },
      { id: 'M4', start: 'N3', end: 'N4', area_cm2: 22 },
      { id: 'M5', start: 'N3', end: 'N5', area_cm2: 28 },
      { id: 'M6', start: 'N4', end: 'N5', area_cm2: 28 },
    ],
  },
];

