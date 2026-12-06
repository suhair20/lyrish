"use client";

import Image from "next/image";
import Link from "next/link";

/** Logo artwork, cut out of the brand image (public/brand). Width : height = 720 : 344. */
export const LOGO = {
  green: "/brand/lyrish-logo-green.png",
  cream: "/brand/lyrish-logo-cream.png",
  width: 720,
  height: 344,
};

/** Small mark: the logo's two leaves on a forest-green disc. */
export function LyrishIcon({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`${className} inline-flex shrink-0 items-center justify-center rounded-full bg-forest`}
    >
      <Image src="/brand/lyrish-leaves-cream.png" alt="" width={70} height={70} className="w-[52%]" />
    </span>
  );
}

export default function Logo({
  href = "/",
  compact = false,
  showTagline = false,
  light = false,
  imgClassName = "h-11 w-auto sm:h-12",
  className = "",
}: {
  href?: string;
  compact?: boolean;
  showTagline?: boolean;
  light?: boolean;
  /** Size of the wordmark image. */
  imgClassName?: string;
  /** Extra classes for the link (or wrapper when href is empty). */
  className?: string;
}) {
  const content = compact ? (
    <LyrishIcon className="h-9 w-9" />
  ) : (
    <span className="flex flex-col items-center leading-none">
      {light ? (
        <Image src={LOGO.cream} alt="Lyrish" width={LOGO.width} height={LOGO.height} priority className={imgClassName} />
      ) : (
        <>
          {/* Green on light themes, cream on the dark theme (switched in globals.css). */}
          <Image src={LOGO.green} alt="Lyrish" width={LOGO.width} height={LOGO.height} priority className={`logo-on-light ${imgClassName}`} />
          <Image src={LOGO.cream} alt="" aria-hidden width={LOGO.width} height={LOGO.height} className={`logo-on-dark ${imgClassName}`} />
        </>
      )}
      {showTagline && (
        <span
          className={`mt-2 text-[10px] font-medium uppercase tracking-[0.3em] ${
            light ? "text-cream/70" : "text-titanium-muted"
          }`}
        >
          Ladies dresses
        </span>
      )}
    </span>
  );

  if (!href) return <span className={className}>{content}</span>;

  return (
    <Link href={href} aria-label="Lyrish home" className={`shrink-0 ${className}`}>
      {content}
    </Link>
  );
}
