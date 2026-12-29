"use client";
import Image from "next/image";
import { Image as ImageIcon } from "lucide-react";
import { useState } from "react";

export function DashboardThumbnail({ src }: { src?: string }) {
  const [failed, setFailed] = useState<string>();
  return (
    <span className="adventure-thumbnail">
      {src && failed !== src ? (
        <Image unoptimized src={src} alt="" width={80} height={50} onError={() => setFailed(src)} />
      ) : (
        <ImageIcon aria-label="Fără fotografie" size={18} />
      )}
    </span>
  );
}
