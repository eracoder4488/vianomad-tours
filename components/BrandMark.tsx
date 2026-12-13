import Link from "next/link";

/** Approved mark (docs/DECISIONS.md): thin single-line Tian Shan ridge + wordmark. */
export function RidgeIcon({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 28 16" width="28" height="16" fill="none" className={className}>
      <path
        d="M1 14.5 8.5 4.5l5 6 6-8.5L27 14.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="vn-focus inline-flex min-h-11 items-center gap-3 rounded-sm text-felt">
      <RidgeIcon className="shrink-0" />
      <span className="font-display text-[1.375rem] leading-none tracking-tight sm:text-2xl">viaNomad.Tours</span>
    </Link>
  );
}
