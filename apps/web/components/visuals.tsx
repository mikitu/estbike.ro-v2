import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { asset } from "../lib/home";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Est Bike Adventure, prima pagină">
      <Image src={asset("brand/est-bike-adventure.png")} alt="" width={170} height={40} unoptimized />
    </Link>
  );
}

export function Photo({ file, sizes, preload = false, className = "" }: {
  file: string; sizes: string; preload?: boolean; className?: string;
}) {
  return <Image className={"photo " + className} src={asset(file)} alt="" fill sizes={sizes} preload={preload} />;
}

export function ArrowLink({ href, children, className = "" }: {
  href: string; children: React.ReactNode; className?: string;
}) {
  return <Link href={href} className={"arrow-link " + className}>{children}<ArrowRight aria-hidden="true" /></Link>;
}
