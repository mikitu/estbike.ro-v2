"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Eye,
  EyeOff,
  GripVertical,
  Layers3,
  LayoutGrid,
  Pencil,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";
import { DataTable } from "../../components/management";
import { saveSection } from "./actions";
import { SpecificationField } from "./specification-field";
import { VariantDialog } from "./variant-dialog";
import { type Product, type Workspace } from "./types";
import "./specifications.css";

export type SpecificationDraft = Omit<Workspace["specifications"][number], "attributeId"> & {
  attributeId?: string;
};
type CategoryAttribute = Workspace["categoryAttributes"][number];
type Filter = NonNullable<CategoryAttribute["filterKey"]>;
const filters: { key: Filter; label: string }[] = [
  { key: "productTypes", label: "Tip" },
  { key: "materials", label: "Material" },
  { key: "ridingStyles", label: "Utilizare" },
];
const normalize = (value: string) =>
  value
    .trim()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ro");
const specKey = (row: SpecificationDraft) => row.attributeId ?? normalize(row.name);

function moved<T>(rows: T[], from: number, to: number) {
  const copy = [...rows];
  const [row] = copy.splice(from, 1);
  copy.splice(to, 0, row);
  return copy;
}

export function SpecificationsWorkspace({
  product,
  data,
  specs,
  site,
  can,
  dirty,
  set,
  saved,
}: {
  product: Product;
  data: Workspace;
  specs: SpecificationDraft[];
  site: string;
  can: boolean;
  dirty: boolean;
  set: (rows: SpecificationDraft[]) => void;
  saved: (message: string) => void;
}) {
  const [drawer, setDrawer] = useState<
    { kind: "spec"; index?: number; seed?: CategoryAttribute } | { kind: "filter"; key?: Filter }
  >();
  const [drag, setDrag] = useState<number>();
  const section = data.categoryAttributes ?? [];
  const registered = filters.filter((item) => product.storefront[item.key].length);
  const categoryURL = "/operatiuni/categorii?tab=atribute&categoryId=" + product.categoryId;
  const pageURL = site + "/produse/" + encodeURIComponent(product.slug);
  const specPreview = specs.filter((spec) => spec.visible);
  const activeSpec = drawer?.kind === "spec" && drawer.index !== undefined ? specs[drawer.index] : undefined;
  const addSpec = (seed?: CategoryAttribute) => setDrawer({ kind: "spec", seed });
  const clear = () => setDrawer(undefined);
  function reorder(from: number, to: number) {
    if (from !== to && to >= 0 && to < specs.length) set(moved(specs, from, to));
  }
  const summaries = [
    {
      name: "Specificații tehnice",
      value: specs.length,
      detail: specPreview.length + " afișate pe pagina produsului",
      Icon: Layers3,
    },
    {
      name: "Atribute de filtrare",
      value: registered.length,
      detail: "Căutare și filtrare în catalog",
      Icon: Tag,
    },
    {
      name: "Categoria produsului",
      value: product.categoryName,
      detail: section.length + " atribute folosite în categorie",
      Icon: LayoutGrid,
    },
  ];
  return (
    <div className="spec-workspace">
      <div className="spec-summary" aria-label="Rezumat specificații">
        {summaries.map(({ name, value, detail, Icon }) => (
          <div className="spec-stat" key={name}>
            <span className="spec-icon">
              <Icon aria-hidden="true" size={21} />
            </span>
            <div>
              <strong>{value}</strong>
              <span>{name}</span>
              <small>{detail}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="spec-pair spec-top">
        <section className="pim-card spec-technical">
          <header>
            <div>
              <h2>Specificații tehnice</h2>
              <p>Caracteristici afișate pe pagina produsului.</p>
            </div>
            {can && (
              <button className="spec-action" onClick={() => addSpec()}>
                <Plus size={15} /> Adaugă specificație
              </button>
            )}
          </header>
          {specs.length ? (
            <div className="pim-scroll">
              <table className="spec-table" aria-label="Specificații tehnice">
                <thead>
                  <tr>
                    {can && (
                      <th scope="col">
                        <span className="spec-sr-only">Ordine</span>
                      </th>
                    )}
                    <th scope="col">Specificație</th>
                    <th scope="col">Valoare</th>
                    <th scope="col">Afișare</th>
                    {can && (
                      <th scope="col">
                        <span className="spec-sr-only">Acțiuni</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {specs.map((row, index) => (
                    <tr
                      key={specKey(row)}
                      onDragOver={(event) => {
                        if (can && drag !== undefined) event.preventDefault();
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        if (drag !== undefined) reorder(drag, index);
                        setDrag(undefined);
                      }}
                    >
                      {can && (
                        <td>
                          <span
                            className="spec-grip"
                            draggable
                            role="img"
                            aria-label="Trage pentru a schimba ordinea"
                            onDragStart={(event) => {
                              event.dataTransfer.setData("text/plain", String(index));
                              setDrag(index);
                            }}
                            onDragEnd={() => setDrag(undefined)}
                          >
                            <GripVertical size={16} />
                          </span>
                        </td>
                      )}
                      <th scope="row">
                        {row.name}
                        {row.filterKey && <small>Și în catalog</small>}
                      </th>
                      <td>{row.value}</td>
                      <td>
                        {can ? (
                          <button
                            className="spec-toggle"
                            type="button"
                            role="switch"
                            data-on={row.visible}
                            aria-checked={row.visible}
                            aria-label={"Afișează " + row.name}
                            onClick={() =>
                              set(
                                specs.map((entry, i) =>
                                  i === index ? { ...entry, visible: !entry.visible } : entry,
                                ),
                              )
                            }
                          >
                            <span />
                          </button>
                        ) : row.visible ? (
                          <Eye size={15} aria-label="Vizibilă" />
                        ) : (
                          <EyeOff size={15} aria-label="Ascunsă" />
                        )}
                      </td>
                      {can && (
                        <td>
                          <div className="spec-row-actions">
                            <button
                              aria-label={"Editează " + row.name}
                              onClick={() => setDrawer({ kind: "spec", index })}
                            >
                              <Pencil size={14} />
                            </button>
                            <details>
                              <summary aria-label={"Mai multe acțiuni pentru " + row.name}>···</summary>
                              <div className="spec-inline-menu">
                                <button disabled={!index} onClick={() => reorder(index, index - 1)}>
                                  <ArrowUp size={14} /> Mută mai sus
                                </button>
                                <button
                                  disabled={index === specs.length - 1}
                                  onClick={() => reorder(index, index + 1)}
                                >
                                  <ArrowDown size={14} /> Mută mai jos
                                </button>
                                <button
                                  onClick={() => {
                                    const note = row.filterKey
                                      ? " Valoarea folosită de filtrul magazinului se păstrează."
                                      : "";
                                    if (confirm("Elimini specificația din fișa produsului?" + note))
                                      set(specs.filter((_, i) => i !== index));
                                  }}
                                >
                                  <Trash2 size={14} /> Elimină
                                </button>
                              </div>
                            </details>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Nicio specificație configurată.</p>
          )}
        </section>
        <section className="pim-card spec-preview">
          <header>
            <div>
              <h2>Previzualizare pe website</h2>
              <p>Specificațiile în ordinea afișării.</p>
            </div>
            {data.preview && (
              <a
                className="pim-button"
                href={pageURL}
                aria-label="Deschide produsul pe website"
                target="_blank"
                rel="noreferrer"
              >
                <ArrowUpRight size={15} />
              </a>
            )}
          </header>
          <span className="status">
            {dirty
              ? "Previzualizare nesalvată"
              : product.publishedAt
                ? "Date salvate · Publicat"
                : "Date salvate · Ciornă"}
          </span>
          <div className="spec-preview-table">
            <h3>Specificații tehnice</h3>
            {specPreview.length ? (
              <dl>
                {specPreview.map((row) => (
                  <div key={specKey(row)}>
                    <dt>{row.name}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>Nicio specificație vizibilă.</p>
            )}
          </div>
        </section>
      </div>
      <div className="spec-pair spec-bottom">
        <section className="pim-card">
          <header>
            <div>
              <h2>Atribute de filtrare</h2>
              <p>Valori folosite în filtrele magazinului.</p>
            </div>
            {can && (
              <button
                className="spec-action"
                disabled={dirty || registered.length === filters.length}
                title={
                  registered.length === filters.length
                    ? "Toate filtrele disponibile sunt configurate."
                    : undefined
                }
                onClick={() => setDrawer({ kind: "filter" })}
              >
                <Plus size={15} /> Adaugă atribut
              </button>
            )}
          </header>
          <DataTable
            columns={["Atribut", "Valoare", "În catalog", "Acțiuni"]}
            emptyTitle="Fără valori pentru filtre"
            emptyHint="Adaugă o valoare la unul dintre filtrele disponibile."
            rows={registered.map((item) => {
              const linked = specs.find((row) => row.filterKey === item.key);
              return {
                key: item.key,
                cells: [
                  item.label,
                  <div className="spec-values" key="value">
                    {product.storefront[item.key].map((value) => (
                      <span key={value} className="status">
                        {value}
                      </span>
                    ))}
                  </div>,
                  <span className="spec-included" key="included">
                    Inclus{linked && <small>Și specificație</small>}
                  </span>,
                  can ? (
                    <button
                      key="edit"
                      type="button"
                      disabled={dirty}
                      aria-label={"Editează filtrul " + item.label}
                      onClick={() => setDrawer({ kind: "filter", key: item.key })}
                    >
                      <Pencil size={14} />
                    </button>
                  ) : (
                    "—"
                  ),
                ],
              };
            })}
          />
          {dirty && can && <p className="spec-note">Salvează specificațiile înainte de a edita filtrele.</p>}
        </section>
        <section className="pim-card spec-category">
          <header>
            <div>
              <h2>Atributele categoriei: {product.categoryName}</h2>
              <p>Atribute folosite de produsele din această categorie.</p>
            </div>
            <Link className="pim-button" href={categoryURL}>
              Vezi categoria <ArrowUpRight size={14} />
            </Link>
          </header>
          <DataTable
            columns={["Atribut", "Tip de valoare", "Utilizare", "Produs"]}
            emptyTitle="Categoria nu are încă atribute folosite"
            emptyHint="Atributele apar aici după ce sunt configurate pe produsele categoriei."
            rows={section.slice(0, 5).map((item) => {
              const configured =
                specs.some((row) => row.attributeId === item.attributeId) ||
                (item.filterKey && product.storefront[item.filterKey].length > 0);
              return {
                key: item.name,
                cells: [
                  item.name,
                  item.dataType === "list" ? "Listă" : "Text",
                  item.uses.map((use) => (use === "filter" ? "Filtrare" : "Specificație")).join(" + "),
                  configured ? (
                    <span className="status" key="state">
                      Configurat
                    </span>
                  ) : can && item.attributeId ? (
                    <button key="state" onClick={() => addSpec(item)}>
                      Configurează
                    </button>
                  ) : (
                    "—"
                  ),
                ],
              };
            })}
          />
          {section.length > 5 && (
            <Link className="spec-more" href={categoryURL}>
              Vezi toate atributele categoriei ({section.length})
            </Link>
          )}
        </section>
      </div>
      {drawer?.kind === "spec" && (
        <SpecificationEditor
          product={product}
          selected={activeSpec}
          seed={drawer.seed}
          blocked={specs.filter((_, i) => i !== drawer.index)}
          known={section}
          close={clear}
          confirm={(row, position) => {
            const index = drawer.index;
            const updated =
              index === undefined ? [...specs, row] : specs.map((item, i) => (i === index ? row : item));
            const from = index ?? updated.length - 1;
            set(position === "first" ? moved(updated, from, 0) : updated);
            clear();
          }}
        />
      )}
      {drawer?.kind === "filter" && (
        <FilterEditor
          product={product}
          definitions={section}
          initial={drawer.key}
          close={clear}
          saved={(text) => {
            clear();
            saved(text);
          }}
        />
      )}
    </div>
  );
}

function SpecificationEditor({
  product,
  selected,
  seed,
  blocked,
  known,
  close,
  confirm,
}: {
  product: Product;
  selected?: SpecificationDraft;
  seed?: CategoryAttribute;
  blocked: SpecificationDraft[];
  known: CategoryAttribute[];
  close: () => void;
  confirm: (row: SpecificationDraft, position: string) => void;
}) {
  const [name, setName] = useState(selected?.name ?? seed?.name ?? "");
  const [id, setId] = useState(selected?.attributeId ?? seed?.attributeId ?? undefined);
  const [value, setValue] = useState(selected?.value ?? "");
  const [visible, setVisible] = useState(selected?.visible ?? true);
  const [position, setPosition] = useState("current");
  const [custom, setCustom] = useState(Boolean(selected && !selected.attributeId));
  const [review, setReview] = useState(false);
  const valueList = useId();
  const valueInput = useId();
  const definition = known.find((item) => item.attributeId && item.attributeId === id);
  const duplicate = blocked.some(
    (row) => (row.attributeId && row.attributeId === id) || normalize(row.name) === normalize(name),
  );
  const applicable = known.filter(
    (item) => item.attributeId && !blocked.some((row) => row.attributeId === item.attributeId),
  );
  const valid = name.trim() && value.trim() && !duplicate && Boolean(id || custom || selected);
  function setAttribute(label: string, key?: string) {
    setName(label);
    setId(key);
    setReview(false);
  }
  return (
    <VariantDialog title={selected ? "Editează specificația" : "Adaugă specificație"} close={close}>
      <form
        className="sku-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          if (!review) {
            setReview(true);
            return;
          }
          confirm(
            {
              attributeId: id,
              name: name.trim(),
              value: value.trim(),
              visible,
              filterKey: selected?.filterKey ?? null,
            },
            position,
          );
        }}
      >
        {selected ? (
          <div>
            <strong>{selected.name}</strong>
            <p>Valoare salvată în fișă · {selected.value}</p>
          </div>
        ) : (
          <>
            {applicable.length > 0 && (
              <div className="spec-suggestions" aria-label="Atribute observate în categorie">
                {applicable.slice(0, 8).map((item) => (
                  <button
                    type="button"
                    key={item.name}
                    aria-pressed={item.attributeId === id}
                    onClick={() => setAttribute(item.name, item.attributeId ?? undefined)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            )}
            <SpecificationField
              productId={product.id}
              name={name}
              disabled={false}
              focus={false}
              onChange={setAttribute}
            />
            {!id && name.trim() && (
              <label className="pim-check">
                <input
                  type="checkbox"
                  checked={custom}
                  onChange={(event) => {
                    setCustom(event.target.checked);
                    setReview(false);
                  }}
                />{" "}
                Creează definiția dacă nu există în registru
              </label>
            )}
          </>
        )}
        {duplicate && <p role="alert">Atributul este deja configurat pe produs.</p>}
        {selected?.filterKey && <p>Salvarea valorii actualizează și filtrul magazinului.</p>}
        <div className="spec-value-input">
          <label htmlFor={valueInput}>Valoare</label>
          {definition?.dataType === "list" && definition.values.length > 0 ? (
            <>
              <input
                id={valueInput}
                required
                maxLength={selected?.filterKey ? 120 : 1000}
                list={valueList}
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  setReview(false);
                }}
              />
              <datalist id={valueList}>
                {definition.values.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </>
          ) : (
            <textarea
              id={valueInput}
              required
              maxLength={selected?.filterKey ? 120 : 1000}
              rows={3}
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setReview(false);
              }}
            />
          )}
        </div>
        <label className="pim-check">
          <input
            type="checkbox"
            checked={visible}
            onChange={(event) => {
              setVisible(event.target.checked);
              setReview(false);
            }}
          />{" "}
          Afișează pe website
        </label>
        <label>
          Poziție
          <select
            value={position}
            onChange={(event) => {
              setPosition(event.target.value);
              setReview(false);
            }}
          >
            <option value="current">{selected ? "Păstrează poziția" : "La final"}</option>
            <option value="first">La început</option>
          </select>
        </label>
        {review && (
          <div className="spec-confirm" role="status">
            <strong>{name}</strong>
            <p>{value}</p>
            <small>{visible ? "Vizibilă pe website" : "Ascunsă pe website"}</small>
          </div>
        )}
        <footer className="sku-footer">
          <button type="button" onClick={close}>
            Anulează
          </button>
          <button className="pim-primary" disabled={!valid}>
            {review ? "Aplică în fișă" : "Verifică specificația"}
          </button>
        </footer>
      </form>
    </VariantDialog>
  );
}

function FilterEditor({
  product,
  definitions,
  initial,
  close,
  saved,
}: {
  product: Product;
  definitions: CategoryAttribute[];
  initial?: Filter;
  close: () => void;
  saved: (message: string) => void;
}) {
  const [key, pick] = useState<Filter>(
    initial ?? filters.find((item) => !product.storefront[item.key].length)?.key ?? "productTypes",
  );
  const [values, setValues] = useState<string[]>(product.storefront[key]);
  const [entry, setEntry] = useState("");
  const [error, setError] = useState("");
  const [pending, transition] = useTransition();
  const options = definitions.find((item) => item.filterKey === key)?.values ?? [];
  const changed = Boolean(entry.trim()) || JSON.stringify(values) !== JSON.stringify(product.storefront[key]);
  const dismiss = () => {
    if (!pending && (!changed || window.confirm("Renunți la modificările filtrului?"))) close();
  };
  const list = useId();
  const add = () => {
    const label = entry.trim();
    if (label && !values.some((value) => normalize(value) === normalize(label))) setValues([...values, label]);
    setEntry("");
  };
  return (
    <VariantDialog title="Atribut de filtrare" close={dismiss}>
      <form
        className="sku-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || entry.trim()) return;
          transition(async () => {
            const result = await saveSection(product.id, {
              section: "filterAttributes",
              key,
              values,
              expectedVersion: product.version,
            });
            if (!result.ok) {
              setError(result.message);
              return;
            }
            saved("Atributul de filtrare a fost salvat.");
          });
        }}
      >
        <label>
          Atribut
          <select
            disabled={Boolean(initial) || pending}
            value={key}
            onChange={(event) => {
              const next = event.target.value as Filter;
              pick(next);
              setValues(product.storefront[next]);
              setEntry("");
            }}
          >
            {filters.map((item) => (
              <option value={item.key} key={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {product.storefront[key].length > 0 && <p>Valori curente · {product.storefront[key].join(" · ")}</p>}
        <div className="spec-suggestions">
          {values.map((value) => (
            <button
              type="button"
              key={value}
              disabled={pending}
              aria-label={"Elimină " + value}
              onClick={() => setValues(values.filter((item) => item !== value))}
            >
              {value} ×
            </button>
          ))}
        </div>
        <label>
          Valoare pentru catalog
          <input
            list={list}
            value={entry}
            disabled={pending}
            maxLength={120}
            onChange={(event) => setEntry(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
          />
        </label>
        <datalist id={list}>
          {options.map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
        <button type="button" disabled={pending || !entry.trim() || values.length >= 30} onClick={add}>
          Adaugă la selecție
        </button>
        {values.length === 0 && product.storefront[key].length > 0 && (
          <p>Salvarea elimină valorile acestui filtru de pe produs.</p>
        )}
        {error && (
          <p role="alert" className="pim-save-feedback" data-kind="error">
            {error}
          </p>
        )}
        <footer className="sku-footer">
          <button type="button" disabled={pending} onClick={dismiss}>
            Anulează
          </button>
          <button className="pim-primary" disabled={pending || Boolean(entry.trim()) || values.length > 30}>
            {pending ? "Se salvează…" : "Salvează filtrul"}
          </button>
        </footer>
      </form>
    </VariantDialog>
  );
}
