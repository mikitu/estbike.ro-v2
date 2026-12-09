"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, GripVertical, ImagePlus, Trash2 } from "lucide-react";
import { VariantDialog } from "./variant-dialog";
import { MediaImage } from "./media-image";
import { Swatch } from "./variant-options";
import { fileSize, mediaName, mediaRoles, moveMedia } from "./media-data";
import { imageUrl, type Media, type Workspace } from "./types";

export function EditMedia({
  image,
  all,
  site,
  colours,
  can,
  canUpload,
  uploads,
  close,
  persist,
  replace,
  makePrimary,
  remove,
  dirty,
}: {
  image: Media;
  all: Media[];
  site: string;
  colours: string[];
  can: boolean;
  canUpload: boolean;
  uploads: Workspace["uploads"];
  close: () => void;
  persist: (media: Media[], text: string) => Promise<string | undefined>;
  replace: () => void;
  makePrimary: () => void;
  remove: () => void;
  dirty: (value: boolean) => void;
}) {
  const [draft, setDraft] = useState(image);
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  const primary = all.find((item) => item.role === "product")?.src === image.src;
  const info = uploads.find((item) => item.src === image.src);
  const changed = JSON.stringify(draft) !== JSON.stringify(image);
  const pair = (change: Partial<Media>) => {
    const next = { ...draft, ...change };
    setDraft(next);
    dirty(JSON.stringify(next) !== JSON.stringify(image));
    say("");
  };
  const dismiss = () => {
    if (!busy && (!changed || confirm("Închizi editorul fără să salvezi modificările?"))) {
      dirty(false);
      close();
    }
  };
  function chooseColour(colour: string, selected: boolean) {
    if (selected) {
      const owner = all.find((item) => item.src !== image.src && item.colours.includes(colour));
      if (
        owner &&
        !confirm(
          "Muți asocierea pentru " + colour + " de la " + mediaName(owner, uploads) + " la această imagine?",
        )
      )
        return;
    }
    pair({ colours: selected ? [...draft.colours, colour] : draft.colours.filter((item) => item !== colour) });
  }
  return (
    <VariantDialog title={can ? "Detalii imagine" : "Vezi imaginea"} close={dismiss}>
      <form
        className="media-dialog-content"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!changed || busy || !can) return;
          if (draft.role === "banner" && draft.colours.length) {
            say("Elimină asocierile de culoare înainte să alegi rolul de banner.");
            return;
          }
          if (draft.role === "banner" && all.some((item) => item.src !== image.src && item.role === "banner")) {
            say("Produsul are deja un banner de descriere.");
            return;
          }
          if (
            primary &&
            draft.role !== "product" &&
            !confirm("Imaginea își va pierde rolul de fotografie principală. Continui?")
          )
            return;
          const next = all.map((item) =>
            item.src === image.src
              ? draft
              : { ...item, colours: item.colours.filter((colour) => !draft.colours.includes(colour)) },
          );
          setBusy(true);
          say("");
          const error = await persist(next, "Detaliile imaginii au fost salvate.");
          if (error) {
            say(error);
            setBusy(false);
          }
        }}
      >
        <div className="media-detail-image">
          <MediaImage src={image.src} site={site} alt={image.alt} large />
        </div>
        <div className="media-detail-meta">
          <strong>{mediaName(image, uploads)}</strong>
          {info && (
            <small>
              {info.width} × {info.height} px · {fileSize(info.bytes)}
            </small>
          )}
          <small>
            Poziția {all.indexOf(image) + 1} · {primary ? "Imagine principală" : mediaRoles[image.role]}
          </small>
          <a className="pim-button" href={imageUrl(image.src, site)} target="_blank" rel="noreferrer">
            Deschide dimensiunea originală <ArrowUpRight size={15} />
          </a>
        </div>
        <label>
          Text alternativ
          <input
            disabled={!can || busy}
            maxLength={500}
            value={draft.alt}
            onChange={(event) => pair({ alt: event.target.value })}
          />
        </label>
        <label>
          Legendă
          <textarea
            disabled={!can || busy}
            rows={2}
            maxLength={500}
            value={draft.caption}
            onChange={(event) => pair({ caption: event.target.value })}
          />
        </label>
        <label>
          Rol media
          <select
            disabled={!can || busy}
            value={draft.role}
            onChange={(event) => pair({ role: event.target.value as Media["role"] })}
          >
            {Object.entries(mediaRoles).map(([role, label]) => (
              <option key={role} value={role} disabled={role === "banner" && draft.colours.length > 0}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {draft.role === "banner" ? (
          <p>Bannerul este afișat în descrierea comercială.</p>
        ) : (
          colours.length > 0 && (
            <fieldset disabled={!can || busy}>
              <legend>Asocieri de culoare</legend>
              <div className="media-colour-options">
                {colours.map((colour) => (
                  <label key={colour} className="pim-check">
                    <input
                      type="checkbox"
                      checked={draft.colours.includes(colour)}
                      onChange={(event) => chooseColour(colour, event.target.checked)}
                    />
                    <Swatch colours={colour.split("/").map((part) => part.trim())} />
                    {colour}
                  </label>
                ))}
              </div>
            </fieldset>
          )
        )}
        {message && (
          <p className="pim-save-feedback" data-kind="error" role="alert">
            {message}
          </p>
        )}
        {can && (
          <div className="media-tools">
            {!primary && image.role === "product" && (
              <button type="button" disabled={busy || changed} onClick={makePrimary}>
                Setează ca imagine principală
              </button>
            )}
            {canUpload && (
              <button type="button" disabled={busy || changed} onClick={replace}>
                <ImagePlus size={15} /> Înlocuiește imaginea
              </button>
            )}
            <button className="media-danger" type="button" disabled={busy || changed} onClick={remove}>
              <Trash2 size={15} /> Elimină asocierea
            </button>
          </div>
        )}
        <footer className="media-dialog-actions">
          <button type="button" disabled={busy} onClick={dismiss}>
            {can ? "Anulează" : "Închide"}
          </button>
          {can && (
            <button className="pim-primary" disabled={busy || !changed}>
              {busy ? "Se salvează…" : "Salvează modificările"}
            </button>
          )}
        </footer>
      </form>
    </VariantDialog>
  );
}

export function ReorderMedia({
  all,
  site,
  uploads,
  close,
  persist,
  dirty,
}: {
  all: Media[];
  site: string;
  uploads: Workspace["uploads"];
  close: () => void;
  persist: (media: Media[], text: string) => Promise<string | undefined>;
  dirty: (value: boolean) => void;
}) {
  const [ordered, setOrdered] = useState(all);
  const [drag, setDrag] = useState<number>();
  const [message, say] = useState("");
  const [busy, setBusy] = useState(false);
  const main = all.find((image) => image.role === "product")?.src;
  const changed = ordered.some((image, index) => image.src !== all[index].src);
  function shift(from: number, to: number) {
    const next = moveMedia(ordered, from, to);
    if (next.find((image) => image.role === "product")?.src !== main) {
      say("Pentru a schimba fotografia principală, folosește acțiunea dedicată din galerie.");
      return;
    }
    setOrdered(next);
    dirty(next.some((image, index) => image.src !== all[index].src));
    say("");
  }
  return (
    <VariantDialog
      title="Reordonează galeria"
      close={() => {
        if (!busy && (!changed || confirm("Renunți la ordinea propusă?"))) {
          dirty(false);
          close();
        }
      }}
    >
      <div className="media-dialog-content">
        <p>Trage imaginile sau folosește săgețile. Ordinea se aplică întregii galerii.</p>
        <ol className="media-reorder-list">
          {ordered.map((image, index) => (
            <li
              key={image.src}
              onDragOver={(event) => {
                if (drag !== undefined && !busy) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (drag !== undefined && !busy) shift(drag, index);
                setDrag(undefined);
              }}
            >
              <span
                className="media-grip"
                draggable={!busy}
                role="img"
                aria-label={"Trage " + mediaName(image, uploads)}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", String(index));
                  setDrag(index);
                }}
                onDragEnd={() => setDrag(undefined)}
              >
                <GripVertical size={17} />
              </span>
              <span className="media-thumb">
                <MediaImage src={image.src} site={site} />
              </span>
              <div>
                <strong>
                  {index + 1}. {image.alt || mediaName(image, uploads)}
                </strong>
                <small>{image.src === main ? "Imagine principală" : mediaRoles[image.role]}</small>
              </div>
              <div className="media-tools">
                <button
                  type="button"
                  aria-label={"Mută mai sus " + index}
                  title="Mută mai sus"
                  disabled={busy || !index}
                  onClick={() => shift(index, index - 1)}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  aria-label={"Mută mai jos " + index}
                  title="Mută mai jos"
                  disabled={busy || index === ordered.length - 1}
                  onClick={() => shift(index, index + 1)}
                >
                  <ArrowDown size={15} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        {message && (
          <p role="alert" className="pim-save-feedback" data-kind="error">
            {message}
          </p>
        )}
        <footer className="media-dialog-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              dirty(false);
              close();
            }}
          >
            Anulează
          </button>
          <button
            className="pim-primary"
            disabled={!changed || busy}
            onClick={async () => {
              setBusy(true);
              const error = await persist(ordered, "Ordinea galeriei a fost salvată.");
              if (error) {
                say(error);
                setBusy(false);
              }
            }}
          >
            {busy ? "Se salvează…" : "Salvează ordinea"}
          </button>
        </footer>
      </div>
    </VariantDialog>
  );
}
