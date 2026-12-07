import Image from "next/image";
import { cn } from "@/lib/utils";

/** Both variants are in the DOM; CSS shows the one matching the theme (no flash, no JS). */
export function LogoMark({ size = 40, className, tone = "auto" }: { size?: number; className?: string; /** "dark" = always the artwork made for dark backgrounds (use on top of photos) */ tone?: "auto" | "dark" }) {
  const h = Math.round(size * (420 / 520));
  return (
    <span className={cn("relative inline-block shrink-0", className)} style={{ width: size, height: h }}>
      {tone === "auto" && <Image src="/brand/logo-mark-light.png" alt="" width={size} height={h} className="dark:hidden" loading="eager" />}
      <Image src="/brand/logo-mark-dark.png" alt="" width={size} height={h} className={tone === "auto" ? "hidden dark:block" : undefined} loading="eager" />
    </span>
  );
}

export function LogoFull({ width = 220, className, priority }: { width?: number; className?: string; priority?: boolean }) {
  const h = Math.round(width * (966 / 900));
  const loading = priority ? "eager" : "lazy";
  return (
    <span className={cn("relative inline-block", className)} style={{ width, height: h }}>
      <Image src="/brand/logo-full-light.png" alt="Laxmi Hair Art Salon" width={width} height={h} className="dark:hidden" loading={loading} />
      <Image src="/brand/logo-full-dark.png" alt="Laxmi Hair Art Salon" width={width} height={h} className="hidden dark:block" loading={loading} />
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex flex-col leading-none", className)}>
      <span className="display text-foreground text-[1.65rem] leading-[1.05]">Laxmi</span>
      <span className="text-tint-text mt-0.5 text-[0.58rem] font-semibold tracking-[0.3em] uppercase">Hair Art Salon</span>
    </span>
  );
}
