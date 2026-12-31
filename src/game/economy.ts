import { CROPS, ITEM_PRICES, PROPERTIES, VEHICLES, VICTORY_NET_WORTH } from './config';
import type { CropId, ItemId, PlotState, SaveState, VehicleType } from './types';

export const SAVE_STORAGE_KEY = 'bogura_life_3d_save_v1';

export function createDefaultSave(): SaveState {
  return {
    money: 2500,
    inventory: {
      wood: 0,
      potato: 0,
      chili: 0,
      eggplant: 0,
      mango: 0,
      banana: 0,
      doi: 1,
    },
    ownedVehicles: ['cng'],
    ownedProperties: [],
    selectedCrop: 'potato',
    completedMissions: 0,
    treesChopped: 0,
    cropsHarvested: 0,
    totalEarned: 2500,
    victoryShown: false,
  };
}

export function calculateInventoryValue(inv: Record<ItemId, number>): number {
  let sum = 0;
  for (const key of Object.keys(ITEM_PRICES) as ItemId[]) {
    sum += (inv[key] || 0) * ITEM_PRICES[key];
  }
  return sum;
}

export function calculatePassiveIncome(ownedProperties: string[]): number {
  let total = 0;
  for (const id of ownedProperties) {
    const p = PROPERTIES.find((x) => x.id === id);
    if (p) total += p.incomePerMin;
  }
  return total;
}

export function calculateNetWorth(state: SaveState): number {
  let total = state.money + calculateInventoryValue(state.inventory);
  for (const v of state.ownedVehicles) {
    total += VEHICLES[v]?.price ?? 0;
  }
  for (const id of state.ownedProperties) {
    const p = PROPERTIES.find((x) => x.id === id);
    if (p) total += p.price;
  }
  return Math.round(total);
}

export function getRankBn(netWorth: number): string {
  if (netWorth >= VICTORY_NET_WORTH) return 'বগুড়ার জমিদার';
  if (netWorth >= 250000) return 'বিশিষ্ট শিল্পপতি';
  if (netWorth >= 120000) return 'সফল ব্যবসায়ী';
  if (netWorth >= 45000) return 'সমৃদ্ধ খামারি';
  if (netWorth >= 15000) return 'উদ্যোক্তা';
  return 'নতুন অভিযাত্রী';
}

export function sellAllInventory(state: SaveState): { next: SaveState; earned: number; itemsSold: number } {
  let earned = 0;
  let itemsSold = 0;
  const nextInv: Record<ItemId, number> = { ...state.inventory };
  for (const key of Object.keys(ITEM_PRICES) as ItemId[]) {
    const count = nextInv[key] || 0;
    if (count > 0) {
      earned += count * ITEM_PRICES[key];
      itemsSold += count;
      nextInv[key] = 0;
    }
  }
  return {
    next: {
      ...state,
      money: state.money + earned,
      totalEarned: state.totalEarned + earned,
      inventory: nextInv,
    },
    earned,
    itemsSold,
  };
}

export function sellSingleItem(state: SaveState, item: ItemId): { next: SaveState; earned: number } {
  const count = state.inventory[item] || 0;
  if (count <= 0) return { next: state, earned: 0 };
  const earned = ITEM_PRICES[item];
  return {
    next: {
      ...state,
      money: state.money + earned,
      totalEarned: state.totalEarned + earned,
      inventory: {
        ...state.inventory,
        [item]: count - 1,
      },
    },
    earned,
  };
}

export function buyVehicle(state: SaveState, type: VehicleType): { ok: boolean; next: SaveState; reason?: string } {
  const spec = VEHICLES[type];
  if (!spec) return { ok: false, next: state, reason: 'অজানা গাড়ি' };
  if (state.ownedVehicles.includes(type)) {
    return { ok: false, next: state, reason: 'ইতিমধ্যেই আপনার সংগ্রহে আছে' };
  }
  if (state.money < spec.price) {
    return { ok: false, next: state, reason: 'পর্যাপ্ত টাকা নেই' };
  }
  return {
    ok: true,
    next: {
      ...state,
      money: state.money - spec.price,
      ownedVehicles: [...state.ownedVehicles, type],
    },
  };
}

export function buyProperty(state: SaveState, propertyId: string): { ok: boolean; next: SaveState; reason?: string } {
  const prop = PROPERTIES.find((p) => p.id === propertyId);
  if (!prop) return { ok: false, next: state, reason: 'বাড়িটি পাওয়া যায়নি' };
  if (state.ownedProperties.includes(propertyId)) {
    return { ok: false, next: state, reason: 'এই বাড়িটি ইতিমধ্যেই আপনার' };
  }
  if (state.money < prop.price) {
    return { ok: false, next: state, reason: 'পর্যাপ্ত টাকা নেই' };
  }
  return {
    ok: true,
    next: {
      ...state,
      money: state.money - prop.price,
      ownedProperties: [...state.ownedProperties, propertyId],
    },
  };
}

export function buyDoiBox(state: SaveState): { ok: boolean; next: SaveState; reason?: string } {
  const cost = 550; // Wholesale cost at Bogura Doi shop, sells at market for 900
  if (state.money < cost) return { ok: false, next: state, reason: '৳৫৫০ প্রয়োজন' };
  return {
    ok: true,
    next: {
      ...state,
      money: state.money - cost,
      inventory: {
        ...state.inventory,
        doi: (state.inventory.doi || 0) + 1,
      },
    },
  };
}

export function plantPlot(plot: PlotState, cropId: CropId, money: number): { ok: boolean; plot: PlotState; money: number; reason?: string } {
  if (plot.stage !== 'empty') return { ok: false, plot, money, reason: 'জমি খালি নয়' };
  const crop = CROPS[cropId];
  if (money < crop.seedCost) return { ok: false, plot, money, reason: `বীজের জন্য ৳${crop.seedCost} প্রয়োজন` };
  return {
    ok: true,
    money: money - crop.seedCost,
    plot: {
      ...plot,
      stage: 'planted',
      cropId,
      progress: 0.05,
    },
  };
}

export function waterPlot(plot: PlotState): { ok: boolean; plot: PlotState } {
  if (plot.stage !== 'planted') return { ok: false, plot };
  return {
    ok: true,
    plot: {
      ...plot,
      stage: 'watered',
    },
  };
}

export function tickPlot(plot: PlotState, dt: number): PlotState {
  if (!plot.cropId) return plot;
  const crop = CROPS[plot.cropId];
  if (plot.stage === 'watered') {
    const nextProgress = Math.min(1, plot.progress + dt / crop.growSeconds);
    return {
      ...plot,
      progress: nextProgress,
      stage: nextProgress >= 1 ? 'ripe' : 'watered',
    };
  }
  if (plot.stage === 'planted') {
    // Slow natural growth even before watering
    const nextProgress = Math.min(0.45, plot.progress + (dt / crop.growSeconds) * 0.25);
    return { ...plot, progress: nextProgress };
  }
  return plot;
}

export function harvestPlot(plot: PlotState): { ok: boolean; plot: PlotState; cropId: CropId | null; yieldCount: number } {
  if (plot.stage !== 'ripe' || !plot.cropId) {
    return { ok: false, plot, cropId: null, yieldCount: 0 };
  }
  const crop = CROPS[plot.cropId];
  return {
    ok: true,
    cropId: plot.cropId,
    yieldCount: crop.yieldCount,
    plot: {
      ...plot,
      stage: 'empty',
      cropId: null,
      progress: 0,
    },
  };
}

export function loadSaveFromStorage(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      inventory: {
        ...def.inventory,
        ...(parsed.inventory || {}),
      },
      ownedVehicles: Array.isArray(parsed.ownedVehicles) && parsed.ownedVehicles.length > 0
        ? (parsed.ownedVehicles as VehicleType[])
        : def.ownedVehicles,
      ownedProperties: Array.isArray(parsed.ownedProperties) ? parsed.ownedProperties : [],
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveToStorage(state: SaveState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}
