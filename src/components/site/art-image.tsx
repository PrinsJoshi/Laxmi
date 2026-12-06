import { getImageProps } from "next/image";
import { cn } from "@/lib/utils";

interface Props {
  desktopSrc: string;
  mobileSrc: string;
  alt: string;
  className?: string;
  sizes?: string;
  /** above-the-fold hero: eager + high fetch priority */
  hero?: boolean;
  /** CSS object-position for each form factor, e.g. "70% 30%" */
  mobilePosition?: string;
  desktopPosition?: string;
  /** viewport width from which the desktop (landscape) photo is used */
  breakpoint?: number;
}

/**
 * Art direction: phones get the portrait photo, laptops/tablets the landscape one - the browser
 * only ever downloads ONE of them, resized and re-encoded (AVIF/WebP) by next/image.
 */
export function ArtImage({
  desktopSrc,
  mobileSrc,
  alt,
  className,
  sizes = "100vw",
  hero,
  mobilePosition = "50% 30%",
  desktopPosition = "70% 30%",
  breakpoint = 768,
}: Props) {
  const common = { alt, sizes, fill: true, quality: 75, ...(hero ? { loading: "eager" as const, fetchPriority: "high" as const } : {}) };
  const desktopSet = getImageProps({ ...common, src: desktopSrc }).props.srcSet;
  const { style, ...mobile } = getImageProps({ ...common, src: mobileSrc }).props;
  return (
    <picture>
      <source media={`(min-width: ${breakpoint}px)`} srcSet={desktopSet} />
      <img
        {...mobile}
        alt={alt}
        className={cn("object-cover", className)}
        style={{ ...style, ["--pos-m" as string]: mobilePosition, ["--pos-d" as string]: desktopPosition, objectPosition: "var(--pos-m)" }}
        data-art
      />
    </picture>
  );
}
