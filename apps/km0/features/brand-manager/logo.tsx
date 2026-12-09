"use client";

import { ImageOff, Link2, Tag, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

export function BrandLogo({ id, version, hasLogo, variant = "list" }: {
  id: string; version: number; hasLogo: boolean; variant?: "list" | "header" | "profile";
}) {
  const [failed, setFailed] = useState<string>();
  const src = "/marca-logo/" + id + "?v=" + version;
  const show = hasLogo && failed !== src;
  const Icon = hasLogo ? ImageOff : Tag;
  return <span className="brand-logo" data-variant={variant} title={show ? undefined : hasLogo ? "Logo indisponibil" : "Fără logo"}>
    {show ? <Image src={src} alt="" width={112} height={60} unoptimized onError={() => setFailed(src)} /> : <Icon size={variant === "list" ? 16 : 23} aria-hidden="true" />}
  </span>;
}

export function BrandLogoFields({ current }: { current?: { id: string; version: number; hasLogo: boolean } }) {
  const [mode, setMode] = useState<"keep" | "upload" | "url" | "remove">("keep");
  const [preview, setPreview] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  function select(next: typeof mode) {
    setPreview("");
    setNotice("");
    setMode(next);
  }
  return <section className="brand-logo-editor" aria-label="Logo marcă">
    <h3>Logo marcă</h3>
    {preview ? <span className="brand-logo" data-variant="profile"><Image src={preview} alt="Previzualizare logo selectat"
      width={112} height={60} unoptimized onError={() => setNotice("Imaginea selectată nu a putut fi previzualizată.")} /></span>
      : current?.hasLogo && mode !== "remove" ? <BrandLogo {...current} variant="profile" /> : <p className="taxonomy-soft">Fără logo{mode === "remove" ? " după salvare" : ""}.</p>}
    <div className="taxonomy-tools">
      <button type="button" className="taxonomy-action" onClick={() => select("upload")} aria-pressed={mode === "upload"}><Upload size={15} aria-hidden="true" />{current?.hasLogo ? "Înlocuiește logo" : "Încarcă logo"}</button>
      <button type="button" className="taxonomy-action" onClick={() => select("url")} aria-pressed={mode === "url"}><Link2 size={15} aria-hidden="true" />Adaugă adresă HTTPS</button>
      {current?.hasLogo && <button type="button" className="taxonomy-action brand-remove" onClick={() => select("remove")} aria-pressed={mode === "remove"}><Trash2 size={15} aria-hidden="true" />Elimină logo</button>}
    </div>
    {mode === "upload" && <label>Fișier logo<input name="brandFile" type="file" required accept="image/png,image/jpeg,image/webp"
      onChange={event => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        setPreview("");
        setNotice("");
        if (!file) return;
        if (file.size > 49152 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          input.value = "";
          setNotice("Alege o imagine PNG, JPEG sau WebP de maximum 48 KB.");
          return;
        }
        setPreview(URL.createObjectURL(file));
      }} /></label>}
    {mode === "url" && <label>Adresă HTTPS pentru logo<input name="brandUrl" type="url" required maxLength={2000} /></label>}
    {mode === "remove" && <><input type="hidden" name="removeLogo" value="on" /><p className="taxonomy-soft">Logo-ul este eliminat când salvezi marca.</p></>}
    {mode !== "keep" && <button type="button" className="taxonomy-action" onClick={() => select("keep")}>Renunță la schimbarea logo-ului</button>}
    <p className="taxonomy-soft">PNG, JPEG sau WebP, maximum 48 KB.</p>
    {notice && <p className="notice brand-error" role="alert">{notice}</p>}
  </section>;
}
