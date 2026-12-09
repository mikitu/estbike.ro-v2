"use client";

import { PaginationControls } from "../../components/pagination";
import { useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Crop,
  Database,
  Ellipsis,
  Grid2X2,
  Image as ImageIcon,
  Layers3,
  Palette,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { DataTable } from "../../components/management";
import { saveSection } from "./actions";
import { EditMedia, ReorderMedia } from "./media-drawers";
import { MediaUpload } from "./media-upload";
import { MediaImage } from "./media-image";
import { fileSize, mediaFormats, mediaName, mediaRoles, moveMedia, normalizeMediaSearch } from "./media-data";
import { Swatch } from "./variant-options";
import { imageUrl, type Media, type Product, type Workspace } from "./types";
import "./media-workspace.css";

type Role = "all" | Media["role"];
type Drawer = { kind: "edit"; image: Media } | { kind: "upload"; image?: Media } | { kind: "reorder" };
const roleChoices = [
  { key: "all", label: "Toate imaginile", Icon: Grid2X2 },
  { key: "product", label: "Fotografii produs", Icon: Layers3 },
  { key: "colour", label: "Fotografii de culoare", Icon: Palette },
  { key: "banner", label: "Banner descriere", Icon: ImageIcon },
] as const;

export function MediaPanel({
  item,
  data,
  site,
  can,
  dirty,
  saved,
  reload,
}: {
  item: Product;
  data: Workspace;
  site: string;
  can: boolean;
  dirty: (value: boolean) => void;
  saved: (text: string) => void;
  reload: () => void;
}) {
  const all = data.media;
  const primary = all.find((image) => image.role === "product");
  const photos = all.filter((image) => image.role === "product");
  const canUpload = can && data.upload && Boolean(data.uploadPolicy);
  const [drawer, setDrawer] = useState<Drawer>();
  const [role, setRole] = useState<Role>("all");
  const [colour, setColour] = useState("");
  const [query, search] = useState("");
  const [missing, setMissing] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [notice, say] = useState("");
  const [pending, transition] = useTransition();
  const term = normalizeMediaSearch(query);
  const matches = all.filter(
    (image) =>
      (role === "all" || image.role === role) &&
      (!colour || image.colours.includes(colour)) &&
      (!missing || !image.alt.trim()) &&
      (!term ||
        normalizeMediaSearch([image.alt, image.caption, mediaName(image, data.uploads)].join(" ")).includes(
          term,
        )),
  );
  const lastPage = Math.max(1, Math.ceil(matches.length / 10)),
    currentPage = Math.min(page, lastPage);
  const visible = matches.slice((currentPage - 1) * 10, currentPage * 10);
  const shown = all.find((image) => image.src === preview) ?? primary;
  const navigationIndex = shown ? photos.findIndex((image) => image.src === shown.src) : -1;
  const selection = new Set(selected);
  const closes = () => setDrawer(undefined);
  const successfully = (text: string) => {
    setDrawer(undefined);
    dirty(false);
    saved(text);
  };
  async function persist(media: Media[], text: string) {
    const result = await saveSection(item.id, { section: "media", expectedVersion: item.version, media });
    if (!result.ok) return result.message;
    successfully(text);
  }
  function run(next: Media[], text: string) {
    if (pending) return;
    say("");
    transition(async () => {
      const error = await persist(next, text);
      if (error) say(error);
    });
  }
  function inspect(image: Media) {
    setPreview(image.src);
    setDrawer({ kind: "edit", image });
  }
  function chooseRole(next: Role) {
    setRole(next);
    setPage(1);
  }
  function browse(direction: number) {
    const index = navigationIndex < 0 ? 0 : (navigationIndex + direction + photos.length) % photos.length;
    setPreview(photos[index]?.src);
  }
  function makePrimary(image: Media) {
    if (image.role !== "product" || image.src === primary?.src) return;
    const index = all.indexOf(image),
      before = primary ? all.indexOf(primary) : 0;
    if (confirm("Setezi această fotografie ca imagine principală a produsului?")) {
      closes();
      run(moveMedia(all, index, before), "Imaginea principală a fost actualizată.");
    }
  }
  function remove(images: Media[]) {
    if (!images.length) return;
    const names = images.length === 1 ? mediaName(images[0], data.uploads) : images.length + " imagini";
    const affectsMain = images.some((image) => image.src === primary?.src);
    const affectedColours = [...new Set(images.flatMap((image) => image.colours))];
    const notes = [
      affectsMain ? " Imaginea principală va fi înlocuită de următoarea fotografie de produs disponibilă." : "",
      affectedColours.length
        ? " Asocierile de culoare vor fi eliminate pentru " + affectedColours.join(", ") + "."
        : "",
      images.some((image) => image.role === "banner") ? " Bannerul va dispărea din descriere." : "",
    ].join("");
    if (confirm("Elimini asocierea cu " + names + "?" + notes + " Fișierele sunt păstrate.")) {
      closes();
      run(
        all.filter((image) => !images.includes(image)),
        "Asocierea media a fost eliminată.",
      );
    }
  }
  const galleryFull = all.length >= (data.uploadPolicy?.maxAssets ?? all.length);
  return (
    <div className="media-workspace" inert={pending}>
      <div className="media-visual">
        <section className="pim-card media-primary">
          <header>
            <h2>Imagine principală</h2>
            {shown && shown.src !== primary?.src && <small>Previzualizare galerie</small>}
          </header>
          <div className="media-primary-photo">
            {shown ? (
              <>
                <MediaImage key={shown.src} src={shown.src} site={site} alt={shown.alt} large />
                {shown.src === primary?.src && (
                  <span className="media-primary-mark">
                    <CircleCheck size={13} /> Principală
                  </span>
                )}
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="media-prev"
                      aria-label="Fotografia anterioară"
                      onClick={() => browse(-1)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="media-next"
                      aria-label="Fotografia următoare"
                      onClick={() => browse(1)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
              </>
            ) : (
              <div className="media-image-error">
                <ImageIcon size={26} /> Nicio imagine principală
              </div>
            )}
          </div>
          <div className="media-primary-tools">
            {shown && (
              <button type="button" className="media-text" onClick={() => inspect(shown)}>
                Vezi detalii <ArrowUpRight size={14} />
              </button>
            )}
            {shown && shown.src !== primary?.src && primary && (
              <button type="button" className="media-text" onClick={() => setPreview(primary.src)}>
                Revino la principală
              </button>
            )}
          </div>
        </section>
        <section className="pim-card media-strip-panel">
          <header>
            <div>
              <h2>Galerie produs</h2>
              <p>Toate imaginile asociate produsului ({all.length}).</p>
            </div>
            <div className="media-tools">
              {can && (
                <button
                  type="button"
                  className="media-accent"
                  disabled={!canUpload || galleryFull}
                  title={
                    !data.upload
                      ? "Stocarea media nu este disponibilă."
                      : galleryFull
                        ? "Galeria a atins limita."
                        : undefined
                  }
                  onClick={() => setDrawer({ kind: "upload" })}
                >
                  <Plus size={16} /> Adaugă imagini
                </button>
              )}
              {can && (
                <button type="button" disabled={all.length < 2} onClick={() => setDrawer({ kind: "reorder" })}>
                  <ArrowUpDown size={15} /> Reordonează
                </button>
              )}
              {data.preview && (
                <details className="media-toolbar-menu">
                  <summary aria-label="Alte acțiuni în galerie">
                    <Ellipsis size={17} />
                  </summary>
                  <a href={site + "/produse/" + encodeURIComponent(item.slug)} target="_blank" rel="noreferrer">
                    Vezi galeria pe website <ArrowUpRight size={14} />
                  </a>
                </details>
              )}
            </div>
          </header>
          {all.length ? (
            <ul className="media-strip" aria-label="Galeria completă">
              {all.map((image) => (
                <li key={image.src}>
                  <button
                    type="button"
                    aria-label={"Detalii " + mediaName(image, data.uploads)}
                    aria-pressed={shown?.src === image.src}
                    title={mediaRoles[image.role]}
                    onClick={() => inspect(image)}
                  >
                    <MediaImage src={image.src} site={site} />
                    {image.src === primary?.src && (
                      <CircleCheck className="media-strip-main" aria-label="Principală" size={15} />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="media-empty">Galeria nu conține imagini.</p>
          )}
          {can && !data.upload && (
            <p className="media-note">Stocarea pentru încărcări este momentan indisponibilă.</p>
          )}
        </section>
      </div>
      <div className="media-management">
        <aside className="pim-card media-roles">
          <h2>Organizare pe roluri</h2>
          <nav aria-label="Roluri media">
            {roleChoices.map(({ key, label, Icon }) => {
              const count = key === "all" ? all.length : all.filter((image) => image.role === key).length;
              return (
                <button key={key} type="button" aria-pressed={role === key} onClick={() => chooseRole(key)}>
                  <Icon aria-hidden="true" size={16} />
                  <span>{label}</span>
                  <small>{count}</small>
                </button>
              );
            })}
          </nav>
        </aside>
        <section className="pim-card media-list">
          <header>
            <h2>Imagini ({matches.length})</h2>
            <div className="media-tools">
              <label>
                <span className="media-sr-only">Caută după descriere, legendă sau fișier</span>
                <input
                  type="search"
                  placeholder="Caută după descriere sau legendă…"
                  value={query}
                  onChange={(event) => {
                    search(event.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label>
                <span className="media-sr-only">Rol</span>
                <select value={role} onChange={(event) => chooseRole(event.target.value as Role)}>
                  <option value="all">Toate rolurile</option>
                  {roleChoices.slice(1).map((entry) => (
                    <option key={entry.key} value={entry.key}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="media-sr-only">Culoare</span>
                <select
                  value={colour}
                  onChange={(event) => {
                    setColour(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Toate culorile</option>
                  {item.filterFacts.colours.map((colour) => (
                    <option key={colour}>{colour}</option>
                  ))}
                </select>
              </label>
            </div>
          </header>
          <div className="media-table-tools">
            <label className="pim-check">
              <input
                type="checkbox"
                checked={missing}
                onChange={(event) => {
                  setMissing(event.target.checked);
                  setPage(1);
                }}
              />{" "}
              Fără text alternativ
            </label>
            {selected.length > 0 && (
              <div className="media-tools">
                <small>{selected.length} selectate</small>
                <button type="button" onClick={() => setSelected([])}>
                  Golește selecția
                </button>
                {can && (
                  <button
                    className="media-danger"
                    type="button"
                    onClick={() => remove(all.filter((image) => selection.has(image.src)))}
                  >
                    Elimină asocierile
                  </button>
                )}
              </div>
            )}
          </div>
          {notice && (
            <p role="alert" data-kind="error" className="pim-save-feedback">
              {notice}
            </p>
          )}
          <DataTable
            columns={["Imagine", "Descriere / legendă", "Rol", "Culoare", "Ordine", "Principală", "Acțiuni"]}
            emptyTitle="Nicio imagine în selecție"
            emptyHint="Schimbă filtrele sau caută după altă descriere."
            rows={visible.map((image) => {
              const index = all.indexOf(image);
              const position = index + 1;
              const main = image.src === primary?.src;
              const name = mediaName(image, data.uploads);
              const shift = (direction: number) => {
                const next = moveMedia(all, index, index + direction);
                if (next.find((item) => item.role === "product")?.src !== primary?.src) {
                  say("Folosește acțiunea «Setează ca principală» pentru a schimba fotografia principală.");
                  return;
                }
                run(next, "Ordinea galeriei a fost salvată.");
              };
              return {
                key: image.src,
                cells: [
                  <span className="media-image-cell" key="image">
                    {can && (
                      <input
                        type="checkbox"
                        aria-label={"Selectează " + name}
                        checked={selection.has(image.src)}
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? [...selected, image.src]
                              : selected.filter((src) => src !== image.src),
                          )
                        }
                      />
                    )}
                    <button type="button" aria-label={"Vezi " + name} onClick={() => inspect(image)}>
                      <MediaImage src={image.src} site={site} />
                    </button>
                  </span>,
                  <span className="media-description" key="description">
                    <strong>{image.alt || name}</strong>
                    {image.caption ? <small>{image.caption}</small> : <small>—</small>}
                  </span>,
                  <span className="status" key="role">
                    {mediaRoles[image.role]}
                  </span>,
                  <span className="media-colour-cell" key="colour">
                    {image.colours.length
                      ? image.colours.map((colour) => (
                          <span key={colour}>
                            <Swatch colours={colour.split("/").map((part) => part.trim())} />
                            {colour}
                          </span>
                        ))
                      : "—"}
                  </span>,
                  <span className="media-order" key="order">
                    {can && (
                      <button
                        type="button"
                        aria-label={"Mută mai sus " + name}
                        disabled={index === 0}
                        onClick={() => shift(-1)}
                      >
                        <ArrowUp size={13} />
                      </button>
                    )}
                    <span>{position}</span>
                    {can && (
                      <button
                        type="button"
                        aria-label={"Mută mai jos " + name}
                        disabled={index === all.length - 1}
                        onClick={() => shift(1)}
                      >
                        <ArrowDown size={13} />
                      </button>
                    )}
                  </span>,
                  main ? (
                    <span className="media-main-cell" key="main">
                      <CircleCheck size={16} /> <span className="media-sr-only">Principală</span>
                    </span>
                  ) : (
                    "—"
                  ),
                  <details className="media-row-actions" key="actions">
                    <summary aria-label={"Acțiuni pentru " + name}>
                      <Ellipsis size={17} />
                    </summary>
                    <div>
                      <button type="button" onClick={() => inspect(image)}>
                        <Pencil size={14} /> {can ? "Editează detaliile" : "Vezi detaliile"}
                      </button>
                      <a href={imageUrl(image.src, site)} target="_blank" rel="noreferrer">
                        Vezi originalul <ArrowUpRight size={14} />
                      </a>
                      {can && image.role === "product" && !main && (
                        <button type="button" onClick={() => makePrimary(image)}>
                          Setează ca principală
                        </button>
                      )}
                      {canUpload && (
                        <button type="button" onClick={() => setDrawer({ kind: "upload", image })}>
                          Înlocuiește imaginea
                        </button>
                      )}
                      {can && (
                        <button type="button" className="media-danger" onClick={() => remove([image])}>
                          <Trash2 size={14} /> Elimină asocierea
                        </button>
                      )}
                    </div>
                  </details>,
                ],
              };
            })}
          />
          <PaginationControls compact hideSingle label="Paginarea imaginilor"
            page={{ pageNumber: currentPage, limit: 10, count: Math.min(10, Math.max(0, matches.length - (currentPage - 1) * 10)), total: matches.length }}
            onChange={({ pageNumber }) => setPage(pageNumber)} />
        </section>
      </div>
      <section className="pim-card media-recommendations">
        <h2>Recomandări pentru imagini</h2>
        <div>
          {[
            {
              title: "Format",
              value: data.uploadPolicy?.types.map((type) => mediaFormats[type]).join(", ") ?? "Indisponibil",
              Icon: ImageIcon,
            },
            {
              title: "Dimensiune",
              value: "Păstrează proporțiile. Alege format lat pentru banner.",
              Icon: Crop,
            },
            {
              title: "Dimensiune fișier",
              value: data.uploadPolicy
                ? "Max. " + fileSize(data.uploadPolicy.maxBytes) + " / imagine"
                : "Indisponibil",
              Icon: Database,
            },
            { title: "Roluri", value: "Fotografie produs, culoare, banner", Icon: Layers3 },
          ].map(({ title, value, Icon }) => (
            <div key={title}>
              <span>
                <Icon size={19} aria-hidden="true" />
              </span>
              <div>
                <strong>{title}</strong>
                <small>{value}</small>
              </div>
            </div>
          ))}
        </div>
      </section>
      {drawer?.kind === "edit" && (
        <EditMedia
          image={drawer.image}
          all={all}
          site={site}
          can={can}
          canUpload={canUpload}
          uploads={data.uploads}
          colours={item.filterFacts.colours}
          close={closes}
          persist={persist}
          dirty={dirty}
          replace={() => setDrawer({ kind: "upload", image: drawer.image })}
          makePrimary={() => makePrimary(drawer.image)}
          remove={() => remove([drawer.image])}
        />
      )}
      {drawer?.kind === "reorder" && (
        <ReorderMedia
          all={all}
          site={site}
          uploads={data.uploads}
          close={closes}
          persist={persist}
          dirty={dirty}
        />
      )}
      {drawer?.kind === "upload" && canUpload && (
        <MediaUpload
          productId={item.id}
          revision={item.version}
          policy={data.uploadPolicy}
          available={Math.max(0, data.uploadPolicy.maxAssets - all.length)}
          replace={drawer.image}
          site={site}
          close={closes}
          success={successfully}
          dirty={dirty}
          reload={() => {
            closes();
            reload();
          }}
        />
      )}
    </div>
  );
}
