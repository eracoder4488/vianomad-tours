"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Entry ritual (principle from the primary reference: loader as a drawn line,
 * then an "Enter" threshold that also unlocks sound). The ridge icon draws
 * itself as loading progresses; then the visitor chooses sound or silence.
 *
 * - Rendered on the server so it is there at first paint; hidden before paint
 *   for visitors who already entered this session (inline script in layout
 *   sets html[data-entered]) and when JavaScript is off (<noscript> style).
 * - Header links stay reachable above it; the chapter behind is `inert`.
 */

export const ENTERED_KEY = "vn-entered";
const RIDGE = "M2 30 16 10l9 11L37 4l21 26";
const RIDGE_LEN = 92;

export function EntryGate(props: { loaded: boolean; onEnter: (withSound: boolean) => void; open: boolean }) {
  const { loaded, open } = props;
  const [progress, setProgress] = useState(0);
  const enterRef = useRef<HTMLButtonElement>(null);

  // Ease towards 0.85 while waiting, then complete on load.
  useEffect(() => {
    if (!open) return;
    if (loaded) {
      setProgress(1);
      return;
    }
    const id = window.setInterval(() => setProgress((p) => p + (0.85 - p) * 0.06), 80);
    return () => window.clearInterval(id);
  }, [loaded, open]);

  const ready = progress >= 1;
  useEffect(() => {
    if (ready && open) enterRef.current?.focus({ preventScroll: true });
  }, [ready, open]);

  return (
    <div
      className={`vn-gate absolute inset-0 z-[15] flex flex-col items-center justify-center px-6 text-center ${open ? "" : "vn-gate--out"}`}
      role="region"
      aria-label="Welcome"
      aria-hidden={!open}
      data-ready={ready || undefined}
      data-no-drag
    >
      <svg aria-hidden viewBox="0 0 60 34" className="h-10 w-[4.5rem] text-felt" fill="none">
        <path d={RIDGE} stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d={RIDGE}
          stroke="var(--color-gold-light)"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={RIDGE_LEN}
          strokeDashoffset={RIDGE_LEN * (1 - progress)}
          className="vn-gate__ridge"
        />
      </svg>
      <p className="mt-5 max-w-[18rem] font-display text-xl leading-snug text-felt md:max-w-none md:text-2xl">
        An interactive journey into the mountains of Kyrgyzstan.
      </p>

      <div className="mt-9 flex min-h-[9.5rem] flex-col items-center">
        {ready ? (
          <>
            <button
              ref={enterRef}
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => props.onEnter(true)}
              className="vn-gate__enter vn-focus"
            >
              <span className="text-[0.8rem] font-medium tracking-[0.14em]">Enter</span>
            </button>
            <p className="mt-3 inline-flex items-center gap-2 text-[0.7rem] tracking-wide text-felt/70">
              <HeadphonesIcon /> Best experienced with sound
            </p>
            <button
              type="button"
              tabIndex={open ? 0 : -1}
              onClick={() => props.onEnter(false)}
              className="vn-focus vn-ghost mt-1 min-h-11 rounded-sm px-3 text-xs text-felt/75 underline-offset-4 hover:underline"
            >
              Enter without sound
            </button>
          </>
        ) : (
          <p className="text-[0.7rem] tracking-[0.18em] text-felt/70 uppercase" role="status">
            Loading the mountains
            <span className="sr-only"> {Math.round(progress * 100)}%</span>
          </p>
        )}
      </div>
    </div>
  );
}

function HeadphonesIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <rect x="3.5" y="14" width="4" height="6" rx="1.2" />
      <rect x="16.5" y="14" width="4" height="6" rx="1.2" />
    </svg>
  );
}
