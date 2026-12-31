import { formatTaka } from '../game/worldMath';
import type { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onContinueVictory: () => void;
}

export function StatusModal({
  hud,
  onResume,
  onRestart,
  onTitle,
  onContinueVictory,
}: StatusModalProps) {
  const isVictory = hud.mode === 'gameover';

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 16, 12, 0.72)' }}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-lg border border-[#e6a93c]/60 bg-[#162119] p-7 text-center shadow-2xl">
        <h2 className="text-3xl font-bold text-[#faf4e6]">
          {isVictory ? 'অভিনন্দন! বগুড়ার জমিদার' : 'খেলা বিরতি'}
        </h2>
        <p className="mt-2 text-sm text-[#cfc8b4]">
          {isVictory
            ? 'আপনি বগুড়ায় অসাধারণ সম্পদ, গাড়ি ও বাড়ি গড়ে তুলেছেন!'
            : 'বিরতি শেষে আবার বগুড়া ভ্রমণে ফিরে যান।'}
        </p>

        <div className="mt-6 grid grid-cols-3 gap-2.5">
          <div className="rounded-md border border-[#f2e8cf]/15 bg-[#101912] p-3">
            <div className="text-xs text-[#cfc8b4]">নগদ টাকা</div>
            <div className="font-num mt-1 text-xl font-bold text-[#f4c45c]">
              {formatTaka(hud.money)}
            </div>
          </div>
          <div className="rounded-md border border-[#f2e8cf]/15 bg-[#101912] p-3">
            <div className="text-xs text-[#cfc8b4]">মোট সম্পদ</div>
            <div className="font-num mt-1 text-xl font-bold text-[#62d68d]">
              {formatTaka(hud.netWorth)}
            </div>
          </div>
          <div className="rounded-md border border-[#f2e8cf]/15 bg-[#101912] p-3">
            <div className="text-xs text-[#cfc8b4]">মিশন সম্পন্ন</div>
            <div className="font-num mt-1 text-xl font-bold text-[#faf4e6]">
              {hud.completedMissions}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {isVictory ? (
            <button
              type="button"
              data-start="true"
              onClick={onContinueVictory}
              className="cursor-pointer rounded-md border border-[#f4c45c] bg-[#1e7a48] px-5 py-2.5 text-base font-bold text-[#faf4e6] hover:bg-[#238f55]"
            >
              মুক্তভাবে ঘুরে বেড়ান
            </button>
          ) : (
            <button
              type="button"
              onClick={onResume}
              className="cursor-pointer rounded-md border border-[#f4c45c] bg-[#1e7a48] px-5 py-2.5 text-base font-bold text-[#faf4e6] hover:bg-[#238f55]"
            >
              খেলা চালিয়ে যান
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="cursor-pointer rounded-md border border-[#f2e8cf]/25 bg-[#1e2c22] px-5 py-2.5 text-sm font-semibold text-[#f2e8cf] hover:bg-[#27382c]"
          >
            নতুন করে শুরু করুন
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="cursor-pointer rounded-md border border-[#f2e8cf]/15 bg-transparent px-5 py-2 text-sm text-[#cfc8b4] hover:text-[#faf4e6]"
          >
            মূল পর্দায় ফিরে যান
          </button>
        </div>
      </div>
    </div>
  );
}
