import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The official Holiday Tribe wordmark (white, 256x150). Only use it on dark or photo surfaces:
 * the app header, hero images and the Captain Console are always dark for this reason.
 */
export function HtLogo({ className, priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/logo-white.webp"
      alt="Holiday Tribe"
      width={256}
      height={150}
      priority={priority}
      className={cn("h-9 w-auto select-none", className)}
    />
  );
}

/** The square Holiday Tribe app icon (used where a small mark is needed). */
export function HtIcon({ className, size = 36 }: { className?: string; size?: number }) {
  return <Image src="/brand/icon.png" alt="" width={size} height={size} aria-hidden className={cn("rounded-xl", className)} />;
}
