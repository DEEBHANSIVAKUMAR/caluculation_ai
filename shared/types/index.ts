// Shared TypeScript types for frontend/backend/python-service communication

export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  avatar?: string;
  preferences: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  units: 'metric' | 'imperial';
  language: string;
  theme: 'light' | 'dark' | 'system';
  learningMode: boolean;
}

export interface Project {
  _id: string;
  user: string;
  title: string;
  description?: string;
  type: 'area' | 'volume';
  status: 'draft' | 'processing' | 'completed' | 'failed' | 'archived';
  images: ProjectImage[];
  scaleReference?: ScaleReference;
  results: CalculationResult[];
  currentResult?: string;
  tags: string[];
  isPublic: boolean;
  shareToken?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectImage {
  _id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  url: string;
  width?: number;
  height?: number;
  metadata?: ImageMetadata;
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  boundaryData?: BoundaryData;
}

export interface ImageMetadata {
  exif?: Record<string, unknown>;
  gps?: {
    latitude: number;
    longitude: number;
    altitude: number;
  };
  scaleReference?: {
    knownLength: number;
    knownLengthUnit: string;
    pixelLength: number;
  };
}

export interface ScaleReference {
  knownLength: number;
  knownLengthUnit: 'mm' | 'cm' | 'm' | 'km' | 'in' | 'ft' | 'yd';
  pixelLength: number;
  calibrationImage?: string;
  pixelsPerUnit?: number;
}

export interface BoundaryData {
  success: boolean;
  boundaries: Vertex[][];
  best_boundary: Vertex[];
  mask_area?: number;
  bbox?: number[];
  stability_score?: number;
  score?: number;
  error?: string;
  processing_time_ms: number;
}

export interface Vertex {
  x: number;
  y: number;
}

export interface CalculationResult {
  _id: string;
  type: 'area' | 'volume';
  value: number;
  unit: string;
  convertedValues: ConvertedValues;
  confidence: number;
  method: string;
  parameters: CalculationParameters;
  steps: CalculationStep[];
  processingTimeMs: number;
  createdAt: string;
}

export interface ConvertedValues {
  squareMeters?: number;
  squareFeet?: number;
  acres?: number;
  hectares?: number;
  squareYards?: number;
  squareKilometers?: number;
  cubicMeters?: number;
  cubicFeet?: number;
  cubicYards?: number;
  liters?: number;
  gallonsUS?: number;
}

export interface CalculationParameters {
  vertices?: Vertex[];
  scale?: ScaleReference;
  areas?: number[];
  distances?: number[];
  [key: string]: unknown;
}

export interface CalculationStep {
  stepNumber: number;
  title: string;
  description: string;
  mathematicalConcept: string;
  formula?: string;
  inputData?: Record<string, unknown>;
  outputData?: Record<string, unknown>;
  visualData?: Record<string, unknown>;
  explanation?: string;
  learningNotes?: string[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: ValidationError[];
  pagination?: Pagination;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role?: 'student' | 'teacher';
}

export interface CreateProjectRequest {
  title: string;
  description?: string;
  type: 'area' | 'volume';
  scaleReference?: ScaleReference;
  tags?: string[];
  isPublic?: boolean;
}

export interface ProcessImageRequest {
  imageId: string;
  promptType: 'auto' | 'points' | 'box';
  points?: number[][];
  labels?: number[];
  box?: number[];
}

export interface CalculateAreaRequest {
  imageId: string;
  method?: string;
  scaleReference?: ScaleReference;
}

export interface CalculateVolumeRequest {
  imageIds: string[];
  method?: 'prismoidal' | 'trapezoidal';
  scaleReference?: ScaleReference;
  distances: number[];
}

export interface PythonServiceHealth {
  status: 'healthy' | 'unhealthy';
  service: string;
  version: string;
  device: string;
  model_loaded: boolean;
}

export interface PythonBoundaryResponse {
  success: boolean;
  boundaries: Vertex[][];
  best_boundary: Vertex[];
  mask_area?: number;
  bbox?: number[];
  stability_score?: number;
  score?: number;
  error?: string;
  processing_time_ms: number;
}

export interface PythonMultiImageResponse {
  success: boolean;
  results: PythonBoundaryResponse[];
  error?: string;
  processing_time_ms: number;
}