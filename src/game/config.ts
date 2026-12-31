import type { CropId, CropSpec, ItemId, LandmarkInfo, PropertySpec, VehicleSpec, VehicleType } from './types';

export const WORLD_HALF = 440; // Expanded 880m x 880m Bogura District Open World
export const TERRAIN_SIZE = 1600; // Extended horizon skirt
export const RIVER_CENTER_X = 185; // Karatoya River flows North-South on the EAST side of Bogura town
export const RIVER_HALF_WIDTH = 16;
export const SATMATHA_RADIUS = 19;
export const ROAD_WIDTH = 13;

export const BRIDGE_Z_LIST = [-250, -15, 220]; // North Matidali Bridge, Central Fateh Ali Bridge, South Banani Bypass Bridge
export const BRIDGE_HALF_WIDTH = 7.4;

export const VICTORY_NET_WORTH = 500000;

export const ITEM_LABELS_BN: Record<ItemId, string> = {
  wood: 'সেগুন কাঠ',
  potato: 'বগুড়ার আলু',
  chili: 'লাল মরিচ',
  eggplant: 'বেগুন',
  mango: 'আম',
  banana: 'সবরি কলা',
  doi: 'বগুড়ার দই',
};

export const ITEM_PRICES: Record<ItemId, number> = {
  wood: 350,
  potato: 260,
  chili: 420,
  eggplant: 300,
  mango: 650,
  banana: 480,
  doi: 900,
};

export const CROPS: Record<CropId, CropSpec> = {
  potato: {
    id: 'potato',
    nameBn: 'বগুড়ার আলু',
    seedCost: 60,
    sellPrice: 260,
    growSeconds: 18,
    yieldCount: 2,
    fruitColor: 0xc2935c,
    plantHeight: 0.7,
  },
  eggplant: {
    id: 'eggplant',
    nameBn: 'বেগুন',
    seedCost: 80,
    sellPrice: 300,
    growSeconds: 22,
    yieldCount: 2,
    fruitColor: 0x6b2f8f,
    plantHeight: 1.0,
  },
  chili: {
    id: 'chili',
    nameBn: 'লাল মরিচ',
    seedCost: 110,
    sellPrice: 420,
    growSeconds: 25,
    yieldCount: 2,
    fruitColor: 0xd93025,
    plantHeight: 1.1,
  },
  banana: {
    id: 'banana',
    nameBn: 'সবরি কলা',
    seedCost: 150,
    sellPrice: 480,
    growSeconds: 28,
    yieldCount: 2,
    fruitColor: 0xe6c229,
    plantHeight: 2.2,
  },
  mango: {
    id: 'mango',
    nameBn: 'আম',
    seedCost: 220,
    sellPrice: 650,
    growSeconds: 32,
    yieldCount: 2,
    fruitColor: 0xf4a11a,
    plantHeight: 2.6,
  },
};

export const CROP_ORDER: CropId[] = ['potato', 'eggplant', 'chili', 'banana', 'mango'];

export const VEHICLES: Record<VehicleType, VehicleSpec> = {
  rickshaw: {
    id: 'rickshaw',
    nameBn: 'বাংলাদেশী রিকশা',
    roleBn: 'শহরের ঐতিহ্যবাহী প্যাডেল রিকশা',
    price: 2000,
    maxSpeed: 10.5,
    accel: 9.5,
    turnRate: 2.3,
    bodyColor: 0xc82333,
    accentColor: 0xf4b41a,
    length: 2.4,
    width: 1.15,
    height: 1.75,
    canWorkMission: 'cng',
  },
  cng: {
    id: 'cng',
    nameBn: 'সিএনজি অটোরিকশা',
    roleBn: 'শহরে দ্রুত রাইড মিশন',
    price: 0,
    maxSpeed: 21,
    accel: 15,
    turnRate: 2.05,
    bodyColor: 0x0f753d,
    accentColor: 0xf1c40f,
    length: 2.95,
    width: 1.45,
    height: 1.85,
    canWorkMission: 'cng',
  },
  easybike: {
    id: 'easybike',
    nameBn: 'ইজিবাইক (টমটম)',
    roleBn: 'পাড়া-মহল্লার ব্যাটারি চালিত বাহন',
    price: 6500,
    maxSpeed: 17,
    accel: 12.5,
    turnRate: 1.95,
    bodyColor: 0x155d96,
    accentColor: 0xf2f4f7,
    length: 3.15,
    width: 1.5,
    height: 1.9,
    canWorkMission: 'cng',
  },
  motorbike: {
    id: 'motorbike',
    nameBn: 'মোটরসাইকেল',
    roleBn: 'ক্ষিপ্র গতির বাইক',
    price: 12000,
    maxSpeed: 31,
    accel: 22,
    turnRate: 2.5,
    bodyColor: 0xb81d24,
    accentColor: 0x1f2428,
    length: 2.15,
    width: 0.78,
    height: 1.15,
  },
  car: {
    id: 'car',
    nameBn: 'প্রাইভেট কার (সেডান)',
    roleBn: 'আধুনিক সেডান গাড়ি',
    price: 45000,
    maxSpeed: 34,
    accel: 20,
    turnRate: 1.9,
    bodyColor: 0xd4dde6,
    accentColor: 0x1d2329,
    length: 4.55,
    width: 1.95,
    height: 1.48,
  },
  truck: {
    id: 'truck',
    nameBn: 'মালবাহী ট্রাক (টাটা)',
    roleBn: 'কাঠ, আলু ও পণ্য ডেলিভারি মিশন',
    price: 65000,
    maxSpeed: 23,
    accel: 10.5,
    turnRate: 1.35,
    bodyColor: 0xd9411e,
    accentColor: 0x148253,
    length: 7.5,
    width: 2.48,
    height: 3.15,
    canWorkMission: 'truck',
  },
  bus: {
    id: 'bus',
    nameBn: 'বগুড়া লোকাল বাস (Hino AK 1J)',
    roleBn: 'সাতমাথা - শেরপুর - মহাস্থানগড় রুট',
    price: 88000,
    maxSpeed: 25,
    accel: 11,
    turnRate: 1.25,
    bodyColor: 0x125496,
    accentColor: 0xe8b222,
    length: 9.8,
    width: 2.55,
    height: 3.45,
    canWorkMission: 'bus',
  },
  hanif_bus: {
    id: 'hanif_bus',
    nameBn: 'হানিফ এন্টারপ্রাইজ (Hino AK 1J)',
    roleBn: 'ঢাকা-বগুড়া-রংপুর হাইওয়ে কোচ',
    price: 135000,
    maxSpeed: 29,
    accel: 13,
    turnRate: 1.2,
    bodyColor: 0x133875,
    accentColor: 0xd92626,
    length: 10.6,
    width: 2.6,
    height: 3.55,
    canWorkMission: 'bus',
  },
  suv: {
    id: 'suv',
    nameBn: 'বিলাসবহুল এসইউভি',
    roleBn: 'সর্বোচ্চ গতি ও স্ট্যাটাস',
    price: 175000,
    maxSpeed: 38,
    accel: 24,
    turnRate: 2.0,
    bodyColor: 0x1a2228,
    accentColor: 0xd4a442,
    length: 4.9,
    width: 2.15,
    height: 1.9,
  },
};

export const VEHICLE_ORDER: VehicleType[] = [
  'rickshaw',
  'cng',
  'easybike',
  'motorbike',
  'car',
  'truck',
  'bus',
  'hanif_bus',
  'suv',
];

export const PROPERTIES: PropertySpec[] = [
  {
    id: 'village_tin',
    nameBn: 'পল্লী টিনের বাড়ি',
    areaBn: 'শিবগঞ্জ গ্রাম',
    descBn: 'বাগানের পাশে সুন্দর টিনশেড বাড়ি ও উঠান।',
    price: 18000,
    incomePerMin: 900,
    x: -265,
    z: -165,
    tier: 'tin',
  },
  {
    id: 'town_brick',
    nameBn: 'জলেশ্বরীতলা পাকা বাড়ি',
    areaBn: 'জলেশ্বরীতলা',
    descBn: 'শহরের কেন্দ্রে দুই তলা ইট-কংক্রিটের বাসা।',
    price: 55000,
    incomePerMin: 2600,
    x: 96,
    z: 92,
    tier: 'brick',
  },
  {
    id: 'river_bungalow',
    nameBn: 'করতোয়া রিভার বাংলো',
    areaBn: 'করতোয়া নদীর পূর্ব পাড়',
    descBn: 'নদীর হাওয়া ও বাগানসহ প্রশস্ত বাংলো বাড়ি।',
    price: 120000,
    incomePerMin: 5800,
    x: 248,
    z: -32,
    tier: 'bungalow',
  },
  {
    id: 'upashahar_duplex',
    nameBn: 'উপশহর আধুনিক ডুপ্লেক্স',
    areaBn: 'উপশহর',
    descBn: 'গ্যারেজ ও লনসহ বগুড়ার সেরা ডুপ্লেক্স ভিলা।',
    price: 240000,
    incomePerMin: 12000,
    x: 276,
    z: 165,
    tier: 'duplex',
  },
];

// Satellite-Accurate Geography of Bogura (Satmatha Center 0,0; North = -Z; South = +Z; East = +X; West = -X)
export const LANDMARKS: LandmarkInfo[] = [
  { id: 'satmatha', nameBn: 'সাতমাথা (বীর শ্রেষ্ঠ চত্বর)', x: 0, z: 0, radius: 30, kind: 'hub', color: '#f1c40f' },
  { id: 'edward_park', nameBn: 'এডওয়ার্ড পার্ক ও নবাববাড়ী', x: 54, z: -34, radius: 26, kind: 'heritage', color: '#2ecc71' },
  { id: 'jaleshwaritala', nameBn: 'জলেশ্বরীতলা ও বগুড়ার দই ঘর', x: 76, z: 62, radius: 26, kind: 'market', color: '#f5b041' },
  { id: 'bazar', nameBn: 'বগুড়া রেলস্টেশন ও রাজাবাজার', x: 58, z: 142, radius: 26, kind: 'market', color: '#e67e22' },
  { id: 'showroom', nameBn: 'বগুড়া গাড়ি শোরুম', x: -58, z: -36, radius: 20, kind: 'showroom', color: '#3498db' },
  { id: 'charmatha', nameBn: 'চারমাথা কেন্দ্রীয় বাস টার্মিনাল', x: -205, z: 45, radius: 34, kind: 'terminal', color: '#27ae60' },
  { id: 'college', nameBn: 'সরকারি আজিজুল হক কলেজ', x: -162, z: -76, radius: 32, kind: 'heritage', color: '#1abc9c' },
  { id: 'szmc', nameBn: 'শহীদ জিয়াউর রহমান মেডিকেল (SZMC)', x: -292, z: 205, radius: 38, kind: 'property', color: '#e74c3c' },
  { id: 'stadium', nameBn: 'শহীদ চান্দু স্টেডিয়াম', x: 46, z: 245, radius: 36, kind: 'heritage', color: '#16a085' },
  { id: 'banani', nameBn: 'বনানী মোড় (ঢাকা মহাসড়ক)', x: 0, z: 345, radius: 28, kind: 'terminal', color: '#f39c12' },
  { id: 'matidali', nameBn: 'মাটিডালী মোড়', x: 0, z: -245, radius: 26, kind: 'terminal', color: '#e6a93c' },
  { id: 'mahasthangarh', nameBn: 'মহাস্থানগড় দুর্গ', x: 0, z: -368, radius: 52, kind: 'heritage', color: '#d45d3c' },
  { id: 'farm', nameBn: 'আপনার বাগান ও খামার (শিবগঞ্জ)', x: -296, z: -165, radius: 30, kind: 'farm', color: '#58d68d' },
  { id: 'forest_west', nameBn: 'শিবগঞ্জ আম ও সেগুন বাগান', x: -330, z: -290, radius: 42, kind: 'forest', color: '#1e8449' },
  { id: 'forest_east', nameBn: 'করতোয়া পূর্ব বনভূমি', x: 295, z: -175, radius: 42, kind: 'forest', color: '#1e8449' },
  { id: 'upashahar', nameBn: 'উপশহর আবাসিক এলাকা', x: 272, z: 165, radius: 38, kind: 'property', color: '#9b59b6' },
];

export const ROAD_SEGMENTS: Array<{ x1: number; z1: number; x2: number; z2: number; width: number }> = [
  // 1. Main N5 North-South Axis (Mahasthangarh <-> Matidali <-> Satmatha <-> Sherpur Road <-> Banani)
  { x1: 0, z1: -410, x2: 0, z2: 410, width: ROAD_WIDTH },
  // 2. Central East-West Axis (Charmatha <-> Satmatha <-> Fateh Ali Bridge <-> Upashahar)
  { x1: -280, z1: -15, x2: 330, z2: -15, width: ROAD_WIDTH },
  // 3. Diagonal: Satmatha <-> Azizul Haque College <-> Shivganj Farm (NW)
  { x1: 0, z1: 0, x2: -162, z2: -76, width: 10.5 },
  { x1: -162, z1: -76, x2: -320, z2: -165, width: 9.5 },
  // 4. Diagonal: Satmatha <-> Gohail Road <-> Charmatha Terminal <-> SZMC Medical (SW)
  { x1: 0, z1: 0, x2: -205, z2: 45, width: 11.5 },
  { x1: -205, z1: 45, x2: -310, z2: 225, width: 11.0 },
  // 5. Diagonal: Satmatha <-> Nawabbari / Jaleshwaritala <-> Rajabazar / Railway Station (SE)
  { x1: 0, z1: 0, x2: 92, z2: 68, width: 10.5 },
  { x1: 92, z1: 68, x2: 92, z2: 220, width: 10.0 },
  // 6. Diagonal: Satmatha <-> Park Road <-> Edward Park <-> Bridge
  { x1: 0, z1: 0, x2: 110, z2: -15, width: 10.0 },
  // 7. North Bypass Ring: Shivganj <-> Matidali <-> North Bridge <-> East Forest
  { x1: -320, z1: -250, x2: 330, z2: -250, width: 10.5 },
  // 8. South Bypass Ring: SZMC Medical <-> Banani <-> South Bridge <-> Upashahar
  { x1: -310, z1: 220, x2: 330, z2: 220, width: 11.5 },
  // 9. West Highway Connector: Farm <-> College <-> Charmatha <-> SZMC
  { x1: -205, z1: -250, x2: -205, z2: 220, width: 10.5 },
  // 10. East Riverfront Road (Upashahar <-> East Forest)
  { x1: 268, z1: -250, x2: 268, z2: 250, width: 10.0 },
];

export const INITIAL_VEHICLE_SPAWNS: Array<{ type: VehicleType; x: number; z: number; yaw: number; owned?: boolean }> = [
  { type: 'cng', x: 14, z: 32, yaw: -Math.PI * 0.75, owned: true },
  { type: 'rickshaw', x: -16, z: 26, yaw: Math.PI * 0.65 },
  { type: 'easybike', x: 24, z: -22, yaw: Math.PI * 0.25 },
  { type: 'motorbike', x: -278, z: -158, yaw: 0.4 },
  { type: 'truck', x: -194, z: 64, yaw: Math.PI * 0.5 },
  { type: 'bus', x: -214, z: 24, yaw: 0 },
  { type: 'hanif_bus', x: -190, z: 26, yaw: 0 },
  { type: 'car', x: -54, z: -24, yaw: -Math.PI * 0.5 },
];

export const BUS_ROUTE_STOPS: Array<{ nameBn: string; x: number; z: number }> = [
  { nameBn: 'সাতমাথা মোড়', x: 0, z: 32 },
  { nameBn: 'চারমাথা বাস টার্মিনাল', x: -205, z: 45 },
  { nameBn: 'মাটিডালী মোড়', x: 0, z: -245 },
  { nameBn: 'মহাস্থানগড় গেট', x: 0, z: -328 },
  { nameBn: 'বনানী মোড় (ঢাকা মহাসড়ক)', x: 0, z: 345 },
];

export interface TruckFreightJob {
  cargoNameBn: string;
  pickupNameBn: string;
  pickupX: number;
  pickupZ: number;
  dropNameBn: string;
  dropX: number;
  dropZ: number;
  reward: number;
}

export const TRUCK_FREIGHT_JOBS: TruckFreightJob[] = [
  {
    cargoNameBn: 'বগুড়ার আলু ও সবজি',
    pickupNameBn: 'রাজাবাজার কাঁচাবাজার আড়ত',
    pickupX: 68,
    pickupZ: 146,
    dropNameBn: 'উপশহর গোডাউন',
    dropX: 268,
    dropZ: 175,
    reward: 3400,
  },
  {
    cargoNameBn: 'সেগুন ও আম কাঠ',
    pickupNameBn: 'শিবগঞ্জ কাঠের ডিপো',
    pickupX: -275,
    pickupZ: -242,
    dropNameBn: 'চারমাথা ট্রাক ইয়ার্ড',
    dropX: -200,
    dropZ: 54,
    reward: 3800,
  },
  {
    cargoNameBn: 'বগুড়ার খাঁটি দই ও মিষ্টি',
    pickupNameBn: 'জলেশ্বরীতলা দই ঘর',
    pickupX: 78,
    pickupZ: 68,
    dropNameBn: 'বনানী হাইওয়ে ডিপো',
    dropX: 14,
    dropZ: 342,
    reward: 3100,
  },
  {
    cargoNameBn: 'নির্মাণ ইট ও বালু',
    pickupNameBn: 'করতোয়া ব্রিজ ঘাট',
    pickupX: 235,
    pickupZ: -15,
    dropNameBn: 'শহীদ জিয়া মেডিকেল সাইট',
    dropX: -275,
    dropZ: 215,
    reward: 4200,
  },
];

export const CNG_ROUTE_STOPS: Array<{ nameBn: string; x: number; z: number }> = [
  { nameBn: 'জলেশ্বরীতলা দই ঘর', x: 76, z: 62 },
  { nameBn: 'সরকারি আজিজুল হক কলেজ', x: -162, z: -76 },
  { nameBn: 'বগুড়া রেলওয়ে স্টেশন', x: 58, z: 142 },
  { nameBn: 'শহীদ চান্দু স্টেডিয়াম', x: 42, z: 242 },
  { nameBn: 'এডওয়ার্ড পার্ক', x: 52, z: -26 },
  { nameBn: 'সাতমাথা স্ট্যান্ড', x: 24, z: 16 },
];
