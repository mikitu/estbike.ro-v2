"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CircleCheck, UploadCloud, X } from "lucide-react";
import { VariantDialog } from "./variant-dialog";
import { startUpload, finishUpload } from "./actions";
import { MediaImage } from "./media-image";
import { fileSize, mediaFormats, mediaRoles } from "./media-data";
import type { Media, Workspace } from "./types";

type Policy = Workspace["uploadPolicy"];
type Entry = {
  id: string;
  file: File;
  preview?: string;
  status: "ready" | "uploading" | "verifying" | "saved" | "error";
  percent: number;
  error?: string;
  uploadId?: string;
  reload?: boolean;
};

function sendToStorage(
  url: string,
  fields: Record<string, string>,
  file: File,
  progress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest(),
      body = new FormData();
    Object.entries(fields).forEach(([name, value]) => body.append(name, value));
    body.append("file", file);
    request.open("POST", url);
    request.timeout = 90_000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) progress(Math.floor((event.loaded / event.total) * 100));
    };
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error()));
    request.onerror = request.ontimeout = () => reject(new Error());
    request.send(body);
  });
}

const stage = {
  ready: "Pregătită",
  uploading: "Se încarcă",
  verifying: "Se verifică în API",
  saved: "Asociată",
  error: "Încărcare eșuată",
};

export function MediaUpload({
  productId,
  revision,
  policy,
  available,
  replace,
  site,
  close,
  success,
  dirty,
  reload,
}: {
  productId: string;
  revision: number;
  policy: Policy;
  available: number;
  replace?: Media;
  site: string;
  close: () => void;
  success: (text: string) => void;
  dirty: (value: boolean) => void;
  reload: () => void;
}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [requiresRefresh, setRequiresRefresh] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const objectUrls = useRef(new Set<string>());
  const version = useRef(revision);
  const running = useRef(false);
  const saved = useRef(0);
  const limit = replace ? 1 : available;
  const allowed = policy.types.map((type) => mediaFormats[type]).join(", ");
  useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);
  function revoke(entry: Entry) {
    if (entry.preview) {
      URL.revokeObjectURL(entry.preview);
      objectUrls.current.delete(entry.preview);
    }
  }
  function append(files: File[]) {
    if (running.current || !files.length || requiresRefresh) return;
    const retained = replace ? [] : entries;
    if (files.length > limit - retained.length) {
      say(
        replace
          ? "Alege o singură imagine pentru înlocuire."
          : "Ai depășit numărul de locuri disponibile în galerie.",
      );
      return;
    }
    if (replace) entries.forEach(revoke);
    const next = files.map((file): Entry => {
      const validType = policy.types.some((type) => type === file.type);
      const error = !validType
        ? "Format nesuportat."
        : file.size < 1 || file.size > policy.maxBytes
          ? "Dimensiune de fișier neacceptată."
          : undefined;
      const preview = validType && !error ? URL.createObjectURL(file) : undefined;
      if (preview) objectUrls.current.add(preview);
      return { id: crypto.randomUUID(), file, preview, status: error ? "error" : "ready", percent: 0, error };
    });
    say("");
    setEntries([...retained, ...next]);
    dirty(true);
  }
  function setEntry(id: string, change: Partial<Entry>) {
    setEntries((current) => current.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));
  }
  function completeMessage() {
    return replace
      ? "Imaginea a fost înlocuită."
      : saved.current === 1
        ? "Imaginea a fost adăugată."
        : saved.current + " imagini au fost adăugate.";
  }
  async function upload(queue: Entry[]) {
    if (running.current || !queue.length || requiresRefresh) return;
    running.current = true;
    setBusy(true);
    say("");
    let completed = 0;
    let mustRefresh = false;
    try {
      for (const entry of queue) {
        let uploadId = entry.uploadId;
        try {
          if (!uploadId) {
            setEntry(entry.id, { status: "uploading", percent: 0, error: undefined });
            const type = policy.types.find((value) => value === entry.file.type);
            if (!type) continue;
            const post = await startUpload(productId, {
              type,
              filename: entry.file.name,
              bytes: entry.file.size,
              expectedVersion: version.current,
              replaceSrc: replace?.src,
            });
            if (!post.ok) {
              setEntry(entry.id, { status: "error", error: post.message, reload: post.reload });
              if (post.reload) {
                mustRefresh = true;
                break;
              }
              continue;
            }
            await sendToStorage(post.url, post.fields, entry.file, (percent) =>
              setEntry(entry.id, { percent }),
            );
            uploadId = post.uploadId;
          }
          setEntry(entry.id, { status: "verifying", percent: 100, error: undefined, uploadId });
          const result = await finishUpload(productId, uploadId, version.current);
          if (!result.ok) {
            setEntry(entry.id, { status: "error", error: result.message, reload: result.reload });
            if (result.reload) {
              mustRefresh = true;
              break;
            }
            continue;
          }
          version.current = result.version;
          completed++;
          saved.current++;
          setEntry(entry.id, { status: "saved", error: undefined });
        } catch {
          setEntry(entry.id, {
            status: "error",
            error: "Transferul către stocare nu a putut fi confirmat. Reîncearcă.",
          });
        }
      }
    } finally {
      setBusy(false);
      running.current = false;
    }
    if (mustRefresh) {
      setRequiresRefresh(true);
      return;
    }
    if (
      completed === queue.length &&
      entries.every((entry) => entry.status === "saved" || queue.some((item) => item.id === entry.id))
    ) {
      dirty(false);
      success(completeMessage());
    }
  }
  const dismiss = () => {
    if (running.current) return;
    const remaining = entries.filter((entry) => entry.status !== "saved");
    if (
      remaining.length &&
      !confirm("Închizi încărcarea? Fișierele neconfirmate vor rămâne în afara galeriei.")
    )
      return;
    dirty(false);
    if (saved.current) success(completeMessage());
    else if (requiresRefresh) reload();
    else close();
  };
  return (
    <VariantDialog title={replace ? "Înlocuiește imaginea" : "Adaugă imagini"} close={dismiss}>
      <div className="media-dialog-content">
        {replace && (
          <div className="media-replace-preview">
            <figure>
              <div>
                <MediaImage src={replace.src} site={site} alt={replace.alt} />
              </div>
              <figcaption>Imagine existentă</figcaption>
            </figure>
            <figure>
              <div>
                {entries[0]?.preview ? (
                  <Image width={240} height={130} src={entries[0].preview} unoptimized alt="Imagine propusă" />
                ) : (
                  "Alege o imagine"
                )}
              </div>
              <figcaption>Înlocuire propusă</figcaption>
            </figure>
            <p>
              Se păstrează rolul „{mediaRoles[replace.role]}”, poziția, descrierea și{" "}
              {replace.colours.length ? replace.colours.join(", ") : "asocierea cu produsul"}.
            </p>
          </div>
        )}
        <div
          className="media-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            append([...event.dataTransfer.files]);
          }}
        >
          <UploadCloud size={27} aria-hidden="true" />
          <strong>{replace ? "Trage imaginea nouă aici" : "Trage imaginile aici"}</strong>
          <small>
            {allowed} · maximum {fileSize(policy.maxBytes)} pe imagine
          </small>
          <input
            hidden
            ref={fileInput}
            type="file"
            multiple={!replace}
            accept={policy.types.join(",")}
            onChange={(event) => {
              append(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={busy || requiresRefresh || limit === 0}
            onClick={() => fileInput.current?.click()}
          >
            {replace ? "Alege imaginea nouă" : "Alege fișiere"}
          </button>
        </div>
        {message && (
          <p role="alert" className="pim-save-feedback" data-kind="error">
            {message}
          </p>
        )}
        {entries.length > 0 && (
          <ul className="media-upload-list" aria-label="Fișiere pregătite">
            {entries.map((entry) => (
              <li key={entry.id}>
                {entry.preview && <Image src={entry.preview} alt="" width={42} height={42} unoptimized />}
                <div>
                  <strong>{entry.file.name}</strong>
                  <small>
                    {stage[entry.status]} · {fileSize(entry.file.size)}
                  </small>
                  {entry.status === "uploading" && (
                    <progress aria-label={"Progres " + entry.file.name} value={entry.percent} max={100} />
                  )}
                  {entry.error && <small role="alert">{entry.error}</small>}
                </div>
                {entry.status === "saved" ? (
                  <CircleCheck size={19} aria-label="Asociată" />
                ) : (
                  <div className="media-tools">
                    {entry.status === "error" && entry.preview && !entry.reload && (
                      <button
                        type="button"
                        disabled={busy || requiresRefresh}
                        onClick={() => void upload([entry])}
                      >
                        Reîncearcă
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={"Scoate " + entry.file.name + " din listă"}
                      disabled={busy}
                      onClick={() => {
                        revoke(entry);
                        const next = entries.filter((item) => item.id !== entry.id);
                        setEntries(next);
                        dirty(next.some((row) => row.status !== "saved"));
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <footer className="media-dialog-actions">
          <button type="button" disabled={busy} onClick={dismiss}>
            {entries.some(entry => entry.status === "saved") ? "Închide" : "Anulează"}
          </button>
          {requiresRefresh ? (
            <button className="pim-primary" onClick={dismiss}>
              Reîncarcă galeria
            </button>
          ) : (
            <button
              type="button"
              className="pim-primary"
              disabled={busy || !entries.some((entry) => entry.status === "ready")}
              onClick={() => void upload(entries.filter((entry) => entry.status === "ready"))}
            >
              {busy ? "Se procesează…" : replace ? "Confirmă înlocuirea" : "Încarcă imaginile"}
            </button>
          )}
        </footer>
      </div>
    </VariantDialog>
  );
}
