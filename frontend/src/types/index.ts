export type NavSection =
  | 'dashboard'
  | 'truss'
  | 'module1'
  | 'module2'
  | 'module3'
  | 'module4'
  | 'module5';

export type SupportType = 'free' | 'pin' | 'roller_y' | 'roller_x';

export interface TrussNode {
  id: string;
  x: number; // meters
  y: number; // meters
  support: SupportType;
  fx: number; // kN
  fy: number; // kN
}

export interface TrussMember {
  id: string;
  start: string;
  end: string;
  area_cm2: number;
}

export interface TrussNodeResult {
  id: string;
  ux_mm: number;
  uy_mm: number;
  rx_kn: number;
  ry_kn: number;
}

export interface TrussMemberResult {
  id: string;
  start: string;
  end: string;
  length_m: number;
  cos: number;
  sin: number;
  area_cm2: number;
  k_axial_kn_m: number;
  force_kn: number;
  stress_mpa: number;
  utilization: number;
  state: 'tension' | 'compression' | 'zero';
}

export interface TrussSolveResponse {
  nodes: TrussNodeResult[];
  members: TrussMemberResult[];
  max_displacement_mm: number;
  max_stress_mpa: number;
  safety_factor: number;
  condition_number: number;
  stiffness_matrix_mn_m: number[][];
  load_vector_kn: number[];
  displacement_vector_mm: number[];
}

