"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { Photo } from "./fields";

export function MediaImage({
  src,
  site,
  alt = "",
  large = false,
}: {
  src: string;
  site: string;
  alt?: string;
  large?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <span className="media-image-error">
        <ImageOff size={large ? 27 : 16} aria-hidden="true" />
        {large ? (
          <>
            <span>Imagine indisponibilă</span>
            <button type="button" onClick={() => setFailed(false)}>
              Reîncarcă imaginea
            </button>
          </>
        ) : (
          <span className="media-sr-only">Imagine indisponibilă</span>
        )}
      </span>
    );
  return <Photo src={src} site={site} alt={alt} onError={() => setFailed(true)} />;
}
