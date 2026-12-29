/**
 * Pure CSS-drawn stack of college textbooks for the landing page hero.
 * Zero external images; responsive widths so it never overflows at 320px–360px.
 */
export function BookStack() {
  return (
    <div
      className="relative mx-auto flex w-full max-w-[340px] flex-col items-center pt-6 pb-2 select-none"
      role="img"
      aria-label="Stack of four sketched college textbooks"
    >
      {/* Top tilted red book */}
      <div className="relative z-40 w-[76%] -rotate-3 rounded-[6px_12px_7px_10px/10px_6px_11px_7px] border-[2px] border-ink bg-accent p-3 shadow-[4px_5px_0px_rgba(14,42,92,0.22)]">
        <div className="flex items-center justify-between gap-2 rounded-[4px] border-[1.5px] border-ink bg-paper px-3 py-2">
          <span className="font-display text-[1.05rem] leading-none text-ink">Data Structures</span>
          <span className="h-3 w-3 rounded-full border border-ink bg-highlighter" />
        </div>
        {/* Page edge lines */}
        <div className="mt-1.5 flex flex-col gap-0.5 px-1">
          <div className="h-[2px] w-full bg-paper/70" />
          <div className="h-[2px] w-11/12 bg-paper/50" />
        </div>
      </div>

      {/* Second book: soft paper with red bookmark ribbon */}
      <div className="relative z-30 -mt-1.5 w-[88%] rotate-1 rounded-[10px_6px_11px_7px/7px_11px_6px_10px] border-[2px] border-ink bg-surface-soft px-4 py-3.5 shadow-[4px_5px_0px_rgba(14,42,92,0.2)]">
        <div className="flex items-center gap-3">
          <div className="h-6 w-2 shrink-0 rounded-[2px] border border-ink bg-paper" />
          <span className="font-display text-[1.125rem] leading-none text-ink">
            Operating Systems
          </span>
        </div>
        {/* Bookmark ribbon hanging down */}
        <div
          aria-hidden="true"
          className="absolute right-6 -bottom-3 h-7 w-4 border-x-[1.5px] border-b-[1.5px] border-ink bg-accent"
          style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)' }}
        />
      </div>

      {/* Third book: highlighter yellow */}
      <div className="relative z-20 -mt-1 w-[82%] -rotate-[1.2deg] rounded-[7px_11px_8px_10px/9px_7px_10px_8px] border-[2px] border-graphite bg-highlighter px-4 py-4 shadow-[4px_5px_0px_rgba(14,42,92,0.2)]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-[1.125rem] leading-none text-ink">Discrete Math</span>
          <span className="font-mono text-[0.7rem] text-graphite">notes</span>
        </div>
        <div className="mt-2 h-[2px] w-3/4 bg-ink/40" />
      </div>

      {/* Bottom heavy navy textbook */}
      <div className="relative z-10 -mt-1 w-[94%] rotate-[0.6deg] rounded-[9px_8px_12px_7px/8px_12px_7px_9px] border-[2px] border-ink bg-ink p-3 shadow-[5px_6px_0px_rgba(14,42,92,0.22)]">
        <div className="flex items-center justify-between rounded-[4px] border border-paper/40 bg-paper px-3 py-2.5">
          <span className="font-display text-[1.15rem] leading-none text-ink">
            Algorithms · 4th Ed.
          </span>
          <span className="font-mono text-[0.75rem] text-graphite">₹</span>
        </div>
      </div>

      {/* Ground sketch shadow line */}
      <div aria-hidden="true" className="mt-3 h-[3px] w-[86%] rounded-full bg-ink/18" />
    </div>
  );
}
