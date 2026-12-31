interface TitleOverlayProps {
  onStart: () => void;
  hasSave: boolean;
  onReset: () => void;
}

export function TitleOverlay({ onStart, hasSave, onReset }: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12">
      {/* Subtle scrim only on left third so Satmatha 3D monument shines unobstructed */}
      <div
        className="pointer-events-none fixed inset-y-0 left-0 w-[44vw] max-w-[560px]"
        style={{
          background:
            'linear-gradient(90deg, rgba(14,22,16,0.72) 0%, rgba(14,22,16,0.34) 65%, rgba(14,22,16,0) 100%)',
        }}
      />

      {/* Bespoke Inline SVG Title Lockup */}
      <div className="relative z-10 max-w-md pt-4">
        <svg
          viewBox="0 0 420 148"
          className="h-auto w-full max-w-[390px] drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="বগুড়া জীবন 3D"
        >
          {/* Terracotta arch emblem inspired by Mahasthangarh & Satmatha */}
          <path
            d="M28 118 L28 62 Q28 24 64 24 L98 24 Q134 24 134 62 L134 118"
            fill="rgba(189,76,53,0.92)"
            stroke="#f4c45c"
            strokeWidth="3.5"
          />
          <path
            d="M46 118 L46 68 Q46 42 81 42 Q116 42 116 68 L116 118"
            fill="#142318"
            stroke="#e6a93c"
            strokeWidth="2"
          />
          {/* Satmatha Spire Silhouette */}
          <polygon points="81,48 89,66 73,66" fill="#f4c45c" />
          <rect x="75" y="66" width="12" height="14" fill="#f5ead2" />
          <circle cx="81" cy="73" r="3.2" fill="#183322" />
          <polygon points="73,118 76,80 86,80 89,118" fill="#d45d3c" />
          <rect x="20" y="116" width="380" height="5" rx="2.5" fill="#e6a93c" />

          {/* Bengali Display Title */}
          <text
            x="152"
            y="74"
            fill="#faf4e6"
            fontFamily="'Hind Siliguri', sans-serif"
            fontSize="50"
            fontWeight="700"
          >
            বগুড়া জীবন
          </text>
          <text
            x="154"
            y="104"
            fill="#f4c45c"
            fontFamily="'Barlow Condensed', 'Hind Siliguri', sans-serif"
            fontSize="24"
            fontWeight="700"
            letterSpacing="2"
          >
            BOGURA OPEN WORLD · 3D
          </text>
        </svg>

        <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="cursor-pointer rounded-md border border-[#f4c45c] bg-[#1e7a48] px-8 py-3 text-lg font-bold text-[#faf7ee] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition-transform duration-150 hover:scale-[1.03] hover:bg-[#238f55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c45c]"
          >
            {hasSave ? 'খেলা শুরু করুন' : 'যাত্রা শুরু করুন'}
          </button>

          {hasSave && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReset();
              }}
              className="cursor-pointer rounded-md border border-[#f2e8cf]/40 bg-[#142018]/85 px-4 py-3 text-sm font-semibold text-[#f2e8cf] transition-colors hover:bg-[#1e3024]"
            >
              নতুন করে শুরু
            </button>
          )}
        </div>
      </div>

      {/* Single flat, borderless control-hint line */}
      <div className="relative z-10 text-sm font-medium tracking-wide text-[#f2e8cf] hud-text-shadow">
        WASD চলাচল · F গাড়ি/নামুন · E গাছ কাটা ও বাগান · Tab বাজার ও মিশন · C ক্যামেরা · Esc বিরতি
      </div>
    </div>
  );
}
