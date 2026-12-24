const LOGO_SRC = "/assets/aistudio/p_6ec655f0.png";

/** Crisp TrustPass logo emblem using the user's uploaded chrome/black TP artwork */
export function TrustPassMark({
  className = "h-8 w-8",
  onDark = false,
}: {
  className?: string;
  onDark?: boolean;
}) {
  return (
    <img
      src={LOGO_SRC}
      alt="TrustPass"
      className={`object-contain select-none ${onDark ? "invert mix-blend-screen brightness-125" : ""} ${className}`}
    />
  );
}

/**
 * Renders the user's actual TP logo subtly as the dark sidebar background.
 * Because the uploaded PNG has a pure white background, invert + mix-blend-screen
 * makes the white disappear cleanly into #0A0D12 while turning the TP sculpture
 * into subtle liquid silver chrome behind the navigation links.
 */
export function TrustPassSidebarBg() {
  return (
    <div className="pointer-events-none select-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <img
        src={LOGO_SRC}
        alt=""
        className="absolute -left-16 bottom-6 w-[430px] max-w-none opacity-[0.17] invert mix-blend-screen contrast-125"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0A0D12]/80 via-[#0A0D12]/30 to-[#0A0D12]/55" />
    </div>
  );
}
