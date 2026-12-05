"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Photo backdrop: fills the nearest `relative` parent with an image plus a dark gradient so white
 * text on top stays readable. If the photo cannot load (offline, CDN blocked) the image is dropped
 * and the dark base shows through, so text never ends up unreadable and no broken-image icon shows.
 */
export function ImageBackdrop({
  src,
  priority = false,
  sizes = "(max-width: 480px) 100vw, 480px",
  overlayClassName = "bg-gradient-to-b from-black/60 to-black/30",
  className,
}: {
  src: string;
  priority?: boolean;
  sizes?: string;
  overlayClassName?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div aria-hidden className={cn("absolute inset-0 bg-ink", className)}>
      {!failed && (
        <Image
          src={src}
          alt=""
          fill
          priority={priority}
          sizes={sizes}
          className="animate-img-in object-cover"
          onError={() => setFailed(true)}
        />
      )}
      <div className={cn("absolute inset-0", failed ? "hero-pattern opacity-90" : overlayClassName)} />
    </div>
  );
}

/** Round glass control for use on top of photos (back, previous, next). */
export function GlassLink({ href, label, children, disabled }: { href: string; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : undefined}
      className={cn("glass-chip flex size-10 shrink-0 items-center justify-center rounded-full", disabled && "pointer-events-none opacity-40")}
    >
      {children}
    </Link>
  );
}

/** Page header with a photo backdrop. Always dark, so text is white in both themes. */
export function BackdropHeader({
  image,
  title,
  subtitle,
  back = "/",
  right,
  children,
  priority = true,
  className,
}: {
  image: string;
  title: string;
  subtitle?: string;
  back?: string | false;
  right?: React.ReactNode;
  children?: React.ReactNode;
  priority?: boolean;
  className?: string;
}) {
  return (
    <header className={cn("relative overflow-hidden rounded-b-[2rem] text-white", className)}>
      <ImageBackdrop src={image} priority={priority} />
      <div className="relative px-4 pb-5 pt-4">
        <div className="flex items-start gap-3">
          {back !== false && (
            <GlassLink href={back} label="Back">
              <ArrowLeft className="size-5" />
            </GlassLink>
          )}
          <div className="min-w-0 flex-1 pt-0.5">
            <h1 className="font-heading text-2xl font-semibold leading-tight">{title}</h1>
            {subtitle && <p className="mt-0.5 text-sm text-white/75">{subtitle}</p>}
          </div>
          {right}
        </div>
        {children}
      </div>
    </header>
  );
}
