import { X } from 'lucide-react';
import {
  CROP_ORDER,
  CROPS,
  ITEM_LABELS_BN,
  ITEM_PRICES,
  LANDMARKS,
  PROPERTIES,
  VEHICLE_ORDER,
  VEHICLES,
} from '../game/config';
import type { CropId, HudSnapshot, ItemId, MissionKind, PanelTab, TimeOfDay, VehicleType } from '../game/types';
import { formatTaka } from '../game/worldMath';

interface BusinessPanelProps {
  hud: HudSnapshot;
  onClose: () => void;
  onTabChange: (tab: PanelTab) => void;
  onStartMission: (kind: MissionKind) => void;
  onCancelMission: () => void;
  onTeleport: (x: number, z: number, label: string) => void;
  onSellAll: () => void;
  onSellSingle: (item: ItemId) => void;
  onBuyDoi: () => void;
  onSelectCrop: (crop: CropId) => void;
  onBuyVehicle: (type: VehicleType) => void;
  onSpawnVehicle: (type: VehicleType) => void;
  onBuyProperty: (id: string) => void;
  onSetTimeOfDay: (tod: TimeOfDay) => void;
}

const MISSION_CARDS: Array<{ kind: MissionKind; titleBn: string; descBn: string; rewardBn: string }> = [
  { kind: 'bus', titleBn: 'হানিফ ও বগুড়া বাস রুট', descBn: 'Hino AK 1J বাসে ৫টি স্টপেজে যাত্রী পৌঁছে দিন।', rewardBn: '৳৩,২০০' },
  { kind: 'truck', titleBn: 'ট্রাক কার্গো ডেলিভারি', descBn: 'ডিপো থেকে ট্রাকে মালামাল লোড করে গুদামে পৌঁছে দিন।', rewardBn: '৳৩,৮০০' },
  { kind: 'cng', titleBn: 'সিএনজি ও রিকশা রাইড', descBn: 'সিএনজি, রিকশা বা গাড়িতে শহরে যাত্রী পৌঁছে দিন।', rewardBn: '৳৯৫০' },
  { kind: 'wood', titleBn: 'গাছ কাটা ও কাঠ সংগ্রহ', descBn: 'যেকোনো গাছের কাছে গিয়ে E চেপে ৩টি গাছ কাটুন।', rewardBn: '৳১,৮০০' },
  { kind: 'harvest', titleBn: 'বাগানের চাষাবাদ', descBn: 'শিবগঞ্জ খামারে চারা লাগান, পানি দিন ও ফসল তুলুন।', rewardBn: '৳১,৫০০' },
];

const TIME_OPTIONS: Array<{ id: TimeOfDay; labelBn: string }> = [
  { id: 'morning', labelBn: 'সকাল' },
  { id: 'noon', labelBn: 'দুপুর' },
  { id: 'golden', labelBn: 'বিকেল' },
  { id: 'dusk', labelBn: 'সন্ধ্যা' },
];

export function BusinessPanel({
  hud,
  onClose,
  onTabChange,
  onStartMission,
  onCancelMission,
  onTeleport,
  onSellAll,
  onSellSingle,
  onBuyDoi,
  onSelectCrop,
  onBuyVehicle,
  onSpawnVehicle,
  onBuyProperty,
  onSetTimeOfDay,
}: BusinessPanelProps) {
  const tabs: Array<{ id: PanelTab; labelBn: string }> = [
    { id: 'missions', labelBn: 'মিশন ও এলাকা' },
    { id: 'market', labelBn: 'বাজার ও বাগান' },
    { id: 'showroom', labelBn: 'গাড়ি শোরুম' },
    { id: 'properties', labelBn: 'বাড়ি ও জমি' },
  ];

  const invEntries = Object.keys(ITEM_PRICES) as ItemId[];
  const totalInvValue = invEntries.reduce((acc, k) => acc + (hud.inventory[k] || 0) * ITEM_PRICES[k], 0);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 16, 12, 0.68)' }}
      role="dialog"
      aria-modal="true"
      aria-label="বগুড়া বাজার ও মিশন প্যানেল"
    >
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-[#e6a93c]/60 bg-[#152018] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#f2e8cf]/15 bg-[#101812] px-5 py-3.5">
          <div>
            <h2 className="text-xl font-bold text-[#faf4e6]">বগুড়া শহর ব্যবস্থাপনা</h2>
            <p className="font-num text-xs text-[#f4c45c]">
              নগদ: {formatTaka(hud.money)} · মোট সম্পদ: {formatTaka(hud.netWorth)} · পদবি: {hud.rankBn}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#f2e8cf]/25 text-[#f2e8cf] hover:bg-[#1f3024]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-[#f2e8cf]/15 bg-[#121c15] px-4 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`cursor-pointer rounded-md px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                hud.panelTab === t.id
                  ? 'bg-[#e6a93c] text-[#141d16]'
                  : 'text-[#d8d1bd] hover:bg-[#1e2d22] hover:text-[#faf4e6]'
              }`}
            >
              {t.labelBn}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {hud.panelTab === 'missions' && (
            <div className="space-y-5">
              {/* Time of Day */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f2e8cf]/10 pb-4">
                <span className="text-sm font-semibold text-[#f2e8cf]">দিনের সময় নির্বাচন</span>
                <div className="flex gap-1.5">
                  {TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSetTimeOfDay(opt.id)}
                      className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold ${
                        hud.timeOfDay === opt.id
                          ? 'bg-[#2fa366] text-white'
                          : 'border border-[#f2e8cf]/20 bg-[#1c2a20] text-[#d8d1bd] hover:bg-[#243629]'
                      }`}
                    >
                      {opt.labelBn}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Mission */}
              {hud.activeMission && (
                <div className="flex items-center justify-between rounded-md border border-[#f4c45c]/60 bg-[#1e2b1d] px-4 py-3">
                  <div>
                    <div className="text-sm font-bold text-[#f4c45c]">চলমান মিশন: {hud.activeMission.titleBn}</div>
                    <div className="text-xs text-[#f2e8cf]">{hud.activeMission.objectiveBn}</div>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelMission}
                    className="cursor-pointer rounded border border-[#d45d3c]/70 px-3 py-1.5 text-xs font-semibold text-[#f5b4a2] hover:bg-[#3a2018]"
                  >
                    বাতিল
                  </button>
                </div>
              )}

              {/* Mission Cards */}
              <div className="grid gap-3 sm:grid-cols-2">
                {MISSION_CARDS.map((m) => (
                  <div
                    key={m.kind}
                    className="flex flex-col justify-between rounded-md border border-[#f2e8cf]/15 bg-[#101812] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-[#faf4e6]">{m.titleBn}</h3>
                        <span className="font-num text-sm font-bold text-[#f4c45c]">{m.rewardBn}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#b9c4b5]">{m.descBn}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartMission(m.kind)}
                      className="mt-3 cursor-pointer rounded bg-[#1e7a48] px-3 py-2 text-xs font-bold text-white hover:bg-[#259457]"
                    >
                      মিশন শুরু করুন
                    </button>
                  </div>
                ))}
              </div>

              {/* Quick Fast Travel to Bogura Landmarks */}
              <div className="border-t border-[#f2e8cf]/10 pt-4">
                <h3 className="mb-2.5 text-sm font-semibold text-[#f2e8cf]">দ্রুত ভ্রমণ (বগুড়ার গুরুত্বপূর্ণ স্থান)</h3>
                <div className="flex flex-wrap gap-2">
                  {LANDMARKS.map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() =>
                        onTeleport(lm.x, lm.z + (lm.kind === 'hub' ? 36 : 16), lm.nameBn)
                      }
                      className="cursor-pointer rounded border border-[#f2e8cf]/20 bg-[#1a261d] px-3 py-1.5 text-xs font-medium text-[#f2e8cf] hover:border-[#e6a93c] hover:bg-[#233427]"
                    >
                      {lm.nameBn}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {hud.panelTab === 'market' && (
            <div className="space-y-5">
              {/* Sell Inventory */}
              <div className="rounded-md border border-[#f2e8cf]/15 bg-[#101812] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f2e8cf]/10 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#faf4e6]">বগুড়া কাঁচাবাজার ও কাঠের আড়ত</h3>
                    <p className="font-num text-xs text-[#b9c4b5]">মোট পণ্যের বাজারমূল্য: {formatTaka(totalInvValue)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onBuyDoi}
                      className="cursor-pointer rounded border border-[#f4c45c]/60 bg-[#522416] px-3 py-2 text-xs font-bold text-[#fbe5b0] hover:bg-[#692f1e]"
                    >
                      বগুড়ার দই কিনুন (৳৫৫০)
                    </button>
                    <button
                      type="button"
                      onClick={onSellAll}
                      disabled={totalInvValue <= 0}
                      className="cursor-pointer rounded bg-[#e6a93c] px-4 py-2 text-xs font-bold text-[#141d16] hover:bg-[#f2ba52] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      সব বিক্রি করুন
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {invEntries.map((item) => {
                    const count = hud.inventory[item] || 0;
                    return (
                      <div
                        key={item}
                        className="flex items-center justify-between rounded border border-[#f2e8cf]/10 bg-[#172219] px-3 py-2"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#faf4e6]">{ITEM_LABELS_BN[item]}</div>
                          <div className="font-num text-xs text-[#b9c4b5]">
                            দাম: {formatTaka(ITEM_PRICES[item])} · মজুদ: {count}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={count <= 0}
                          onClick={() => onSellSingle(item)}
                          className="cursor-pointer rounded bg-[#1e7a48] px-3 py-1 text-xs font-semibold text-white hover:bg-[#259457] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          বিক্রি
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Crop Seed Picker */}
              <div>
                <h3 className="mb-2 text-sm font-bold text-[#faf4e6]">বাগানের চারা নির্বাচন করুন</h3>
                <div className="grid gap-2 sm:grid-cols-3">
                  {CROP_ORDER.map((cid) => {
                    const c = CROPS[cid];
                    const active = hud.selectedCrop === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => onSelectCrop(cid)}
                        className={`cursor-pointer rounded-md border p-3 text-left transition-colors ${
                          active
                            ? 'border-[#62d68d] bg-[#1b3623]'
                            : 'border-[#f2e8cf]/15 bg-[#101812] hover:border-[#f2e8cf]/35'
                        }`}
                      >
                        <div className="text-sm font-bold text-[#faf4e6]">{c.nameBn}</div>
                        <div className="font-num mt-0.5 text-xs text-[#f4c45c]">
                          বীজ {formatTaka(c.seedCost)} · বিক্রি {formatTaka(c.sellPrice)}×{c.yieldCount}
                        </div>
                        <div className="text-[11px] text-[#b9c4b5]">সময়: {c.growSeconds} সেকেন্ড</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {hud.panelTab === 'showroom' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {VEHICLE_ORDER.map((vt) => {
                const v = VEHICLES[vt];
                const owned = hud.ownedVehicles.includes(vt);
                return (
                  <div
                    key={vt}
                    className="flex flex-col justify-between rounded-md border border-[#f2e8cf]/15 bg-[#101812] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-[#faf4e6]">{v.nameBn}</h3>
                        <span className="font-num text-sm font-bold text-[#f4c45c]">
                          {owned ? 'সংগ্রহে আছে' : formatTaka(v.price)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#b9c4b5]">{v.roleBn}</p>
                      <div className="font-num mt-2 text-xs text-[#d8d1bd]">
                        সর্বোচ্চ গতি: {Math.round(v.maxSpeed * 3.6)} km/h
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => onSpawnVehicle(vt)}
                          className="w-full cursor-pointer rounded bg-[#24689c] px-3 py-2 text-xs font-bold text-white hover:bg-[#2c7dba]"
                        >
                          গাড়িটি সামনে আনুন
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={hud.money < v.price}
                          onClick={() => onBuyVehicle(vt)}
                          className="w-full cursor-pointer rounded bg-[#e6a93c] px-3 py-2 text-xs font-bold text-[#141d16] hover:bg-[#f2ba52] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          কিনুন ({formatTaka(v.price)})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {hud.panelTab === 'properties' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {PROPERTIES.map((prop) => {
                const owned = hud.ownedProperties.includes(prop.id);
                return (
                  <div
                    key={prop.id}
                    className="flex flex-col justify-between rounded-md border border-[#f2e8cf]/15 bg-[#101812] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-[#faf4e6]">{prop.nameBn}</h3>
                        <span className="font-num text-sm font-bold text-[#62d68d]">
                          +{formatTaka(prop.incomePerMin)}/মি.
                        </span>
                      </div>
                      <div className="text-xs font-medium text-[#f4c45c]">{prop.areaBn}</div>
                      <p className="mt-1 text-xs text-[#b9c4b5]">{prop.descBn}</p>
                    </div>
                    <div className="mt-3 flex gap-2">
                      {owned ? (
                        <button
                          type="button"
                          onClick={() => onTeleport(prop.x, prop.z + 10, prop.nameBn)}
                          className="w-full cursor-pointer rounded bg-[#1e7a48] px-3 py-2 text-xs font-bold text-white hover:bg-[#259457]"
                        >
                          বাড়িতে যান (আপনার)
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={hud.money < prop.price}
                          onClick={() => onBuyProperty(prop.id)}
                          className="w-full cursor-pointer rounded bg-[#e6a93c] px-3 py-2 text-xs font-bold text-[#141d16] hover:bg-[#f2ba52] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          বাড়িটি কিনুন ({formatTaka(prop.price)})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
