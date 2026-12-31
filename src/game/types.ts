export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraMode = 'chase' | 'wide' | 'overhead';

export type TimeOfDay = 'morning' | 'noon' | 'golden' | 'dusk';

export type VehicleType =
  | 'rickshaw'
  | 'cng'
  | 'easybike'
  | 'motorbike'
  | 'car'
  | 'truck'
  | 'bus'
  | 'hanif_bus'
  | 'suv';

export type CropId = 'potato' | 'chili' | 'eggplant' | 'mango' | 'banana';

export type ItemId = 'wood' | 'potato' | 'chili' | 'eggplant' | 'mango' | 'banana' | 'doi';

export type PlotStage = 'empty' | 'planted' | 'watered' | 'ripe';

export type MissionKind = 'wood' | 'harvest' | 'bus' | 'truck' | 'cng';

export type PanelTab = 'missions' | 'market' | 'showroom' | 'properties';

export interface VehicleSpec {
  id: VehicleType;
  nameBn: string;
  roleBn: string;
  price: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  bodyColor: number;
  accentColor: number;
  length: number;
  width: number;
  height: number;
  canWorkMission?: MissionKind;
}

export interface PropertySpec {
  id: string;
  nameBn: string;
  areaBn: string;
  descBn: string;
  price: number;
  incomePerMin: number;
  x: number;
  z: number;
  tier: 'tin' | 'brick' | 'bungalow' | 'duplex';
}

export interface CropSpec {
  id: CropId;
  nameBn: string;
  seedCost: number;
  sellPrice: number;
  growSeconds: number;
  yieldCount: number;
  fruitColor: number;
  plantHeight: number;
}

export interface LandmarkInfo {
  id: string;
  nameBn: string;
  x: number;
  z: number;
  radius: number;
  kind: 'hub' | 'heritage' | 'market' | 'showroom' | 'terminal' | 'farm' | 'forest' | 'property';
  color: string;
}

export interface PlotState {
  id: number;
  x: number;
  z: number;
  stage: PlotStage;
  cropId: CropId | null;
  progress: number; // 0..1
}

export interface ActiveMission {
  id: string;
  kind: MissionKind;
  titleBn: string;
  objectiveBn: string;
  reward: number;
  targetX: number;
  targetZ: number;
  stopsRemaining: number;
  totalStops: number;
  requiredVehicle?: VehicleType[];
  phase?: 'pickup' | 'deliver';
  cargoNameBn?: string;
}

export interface SaveState {
  money: number;
  inventory: Record<ItemId, number>;
  ownedVehicles: VehicleType[];
  ownedProperties: string[];
  selectedCrop: CropId;
  completedMissions: number;
  treesChopped: number;
  cropsHarvested: number;
  totalEarned: number;
  victoryShown: boolean;
}

export interface HudPrompt {
  key: string;
  labelBn: string;
  subBn?: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'gold' | 'green' | 'warn';
}

export interface MinimapMarker {
  x: number;
  z: number;
  color: string;
  kind: 'vehicle' | 'mission' | 'landmark' | 'tree' | 'farm';
  label?: string;
}

export interface HudSnapshot {
  mode: GameMode;
  money: number;
  netWorth: number;
  rankBn: string;
  areaNameBn: string;
  speedKmh: number;
  inVehicle: VehicleType | null;
  inVehicleNameBn: string | null;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  muted: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  inventory: Record<ItemId, number>;
  ownedVehicles: VehicleType[];
  ownedProperties: string[];
  selectedCrop: CropId;
  activeMission: ActiveMission | null;
  completedMissions: number;
  treesChopped: number;
  cropsHarvested: number;
  totalEarned: number;
  prompt: HudPrompt | null;
  toast: ToastMessage | null;
  passiveIncomePerMin: number;
  panelOpen: boolean;
  panelTab: PanelTab;
  plotsRipe: number;
  plotsWatered: number;
  plotsEmpty: number;
  victoryAvailable: boolean;
}
