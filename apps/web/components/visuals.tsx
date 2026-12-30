import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { asset } from "../lib/home";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Est Bike Adventure, prima pagină">
      <Image
        src={asset("brand/logo-estbike-red.png")}
        alt=""
        width={2172}
        height={724}
        sizes="(max-width: 640px) 145px, clamp(170px, 16.6vw, 319px)"
        quality={85}
      />
    </Link>
  );
}

export function Photo({ file, src, sizes, preload = false, className = "", alt = "" }: {
  file?: string; src?: string; sizes: string; preload?: boolean; className?: string; alt?: string;
}) {
  const source = src ?? (file ? asset(file) : undefined);
  if (!source) return null;
  // Managed showroom media must remain available when image transformations are unavailable.
  return <Image unoptimized={Boolean(src) || source.startsWith("/assets/showroom/")} className={"photo " + className} src={source} alt={alt} fill sizes={sizes} quality={85} preload={preload} />;
}

export function ArrowLink({ href, children, className = "" }: {
  href: string; children: React.ReactNode; className?: string;
}) {
  return <Link href={href} className={"arrow-link " + className}>{children}<ArrowRight aria-hidden="true" /></Link>;
}
