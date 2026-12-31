import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buyDoiBox,
  buyProperty,
  buyVehicle,
  calculateNetWorth,
  calculatePassiveIncome,
  createDefaultSave,
  getRankBn,
  harvestPlot,
  plantPlot,
  sellAllInventory,
  tickPlot,
  waterPlot,
} from './economy';
import { PROPERTIES, VEHICLES } from './config';

test('economy: default save and net worth calculation', () => {
  const s = createDefaultSave();
  assert.equal(s.money, 2500);
  assert.equal(calculateNetWorth(s), 2500 + 900); // 1 starter doi
  assert.equal(getRankBn(5000), 'নতুন অভিযাত্রী');
  assert.equal(getRankBn(500000), 'বগুড়ার জমিদার');
});

test('economy: selling all inventory credits cash and empties items', () => {
  const s = createDefaultSave();
  s.inventory.wood = 4;
  s.inventory.mango = 2;
  s.inventory.doi = 1;
  const { next, earned, itemsSold } = sellAllInventory(s);
  assert.equal(itemsSold, 7);
  assert.equal(earned, 4 * 350 + 2 * 650 + 900);
  assert.equal(next.money, s.money + earned);
  assert.equal(next.inventory.wood, 0);
  assert.equal(next.inventory.mango, 0);
});

test('economy: buying vehicles and properties validates funds', () => {
  const poor = createDefaultSave();
  const failCar = buyVehicle(poor, 'car');
  assert.equal(failCar.ok, false);

  const rich = { ...poor, money: 200000 };
  const okCar = buyVehicle(rich, 'car');
  assert.equal(okCar.ok, true);
  assert.equal(okCar.next.money, 200000 - VEHICLES.car.price);
  assert.ok(okCar.next.ownedVehicles.includes('car'));

  const okProp = buyProperty(okCar.next, PROPERTIES[0].id);
  assert.equal(okProp.ok, true);
  assert.equal(calculatePassiveIncome(okProp.next.ownedProperties), PROPERTIES[0].incomePerMin);
});

test('economy: wholesale doi box yields profit when sold at market', () => {
  const s = { ...createDefaultSave(), money: 1000, inventory: { ...createDefaultSave().inventory, doi: 0 } };
  const bought = buyDoiBox(s);
  assert.equal(bought.ok, true);
  assert.equal(bought.next.money, 450);
  const sold = sellAllInventory(bought.next);
  assert.equal(sold.earned, 900);
  assert.equal(sold.next.money, 1350);
});

test('garden: full plot lifecycle empty -> planted -> watered -> ripe -> harvested', () => {
  const emptyPlot = { id: 0, x: 0, z: 0, stage: 'empty' as const, cropId: null, progress: 0 };
  const p = plantPlot(emptyPlot, 'potato', 500);
  assert.equal(p.ok, true);
  assert.equal(p.plot.stage, 'planted');
  assert.equal(p.money, 440);

  const w = waterPlot(p.plot);
  assert.equal(w.ok, true);
  assert.equal(w.plot.stage, 'watered');

  const g = tickPlot(w.plot, 25);
  assert.equal(g.stage, 'ripe');
  assert.equal(g.progress, 1);

  const h = harvestPlot(g);
  assert.equal(h.ok, true);
  assert.equal(h.cropId, 'potato');
  assert.equal(h.yieldCount, 2);
  assert.equal(h.plot.stage, 'empty');
});
