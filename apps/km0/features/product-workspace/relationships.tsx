"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowUpRight, ChevronLeft, ChevronRight, Eye, GripVertical, Layers3, Link2, MoreHorizontal, Package, Plus, ShoppingBag,
} from "lucide-react";
import { MerchandisingCard } from "./merchandising-card";
import { MerchandisingSelector } from "./merchandising-select";
import { VariantDialog } from "./variant-dialog";
import type { Card, Directory, Product, Workspace } from "./types";
import "./merchandising.css";

const sections = {
  related: { title: "Produse similare", intro: "Alternative comparabile pentru clienții care analizează mai multe opțiuni.", icon: Package },
  complementary: { title: "Completează-ți echipamentul", intro: "Echipamente și accesorii recomandate pentru aceeași activitate.", icon: ShoppingBag },
};
type Group = keyof typeof sections;

function sameOrder(first: Card[], second: Card[]) {
  return first.length === second.length && first.every((card, index) => card.key === second[index].key);
}

type Props = {
  product: Product; data: Workspace; related: Card[]; complementary: Card[];
  set: (group: Group, cards: Card[]) => void;
  site: string; brands: Directory[]; categories: Directory[]; can: boolean;
};

export function Merchandising({ product, data, related, complementary, set, site, brands, categories, can }: Props) {
  const [selector, select] = useState<Group>();
  const [preview, showPreview] = useState(false);
  const draft = !sameOrder(data.related, related) || !sameOrder(data.complementary, complementary);
  const current = { related, complementary };
  return <div className="merch-workspace">
    <section className="pim-card merch-intro">
      <div className="merch-intro-label"><span className="merch-icon"><Layers3 size={23} /></span><div>
        <h2>Produse asociate</h2><p>Gestionează alternativele și recomandările pentru acest produs.</p>
      </div></div>
      <button type="button" onClick={() => showPreview(true)}><Eye size={16} /> Previzualizează recomandările <ArrowUpRight size={13} /></button>
    </section>
    {(Object.keys(sections) as Group[]).map(group => <MerchandisingLane
      key={group} group={group} cards={current[group]} site={site} can={can} change={cards => set(group, cards)} add={() => select(group)} />)}
    <section className="pim-card merch-lane">
      <header className="merch-lane-heading">
        <span className="merch-icon"><Link2 size={20} /></span>
        <h3>Accesorii obligatorii</h3>
        <p>Componente necesare pentru instalare, utilizare sau compatibilitate.</p>
      </header>
      <div className="merch-required">
        <Package size={22} aria-hidden="true" />
        <strong>Nu există accesorii obligatorii configurate.</strong>
        <small>Asocierile tehnice așteaptă suportul motorului de compatibilitate.</small>
      </div>
    </section>
    {selector && <MerchandisingSelector product={product} group={sections[selector].title}
      existing={current[selector]} other={current[selector === "related" ? "complementary" : "related"]}
      site={site} brands={brands} categories={categories} close={() => select(undefined)}
      apply={cards => set(selector, [...current[selector], ...cards])} />}
    {preview && <MerchandisingPreview data={data} current={current} draft={draft} site={site} close={() => showPreview(false)} />}
  </div>;
}

function MerchandisingLane({ group, cards, site, can, change, add }: {
  group: Group; cards: Card[]; site: string; can: boolean; change: (cards: Card[]) => void; add: () => void;
}) {
  const { title, intro, icon: Icon } = sections[group];
  const strip = useRef<HTMLUListElement>(null);
  const [dragging, setDragging] = useState<string>();
  const [target, insertAt] = useState<{ key: string; after: boolean }>();
  const [menu, showMenu] = useState<string>();
  function reposition(key: string, start: number) {
    const card = cards.find(item => item.key === key);
    if (!card) return;
    const others = cards.filter(item => item.key !== key);
    others.splice(start, 0, card);
    if (!sameOrder(others, cards)) change(others);
    showMenu(undefined);
  }
  function scroll(direction: number) {
    const element = strip.current;
    element?.scrollBy({ left: direction * ((element.firstElementChild?.clientWidth ?? 140) + 10) * 2, behavior: "smooth" });
  }
  return <section className="pim-card merch-lane" aria-label={title}>
    <header className="merch-lane-heading">
      <span className="merch-icon"><Icon size={20} /></span>
      <h3>{title} <small>{cards.length}</small></h3><p>{intro}</p>
    </header>
    <div className="merch-lane-content">
      {cards.length > 0 && <div className="merch-arrow-controls">
        <button type="button" aria-label={"Produse anterioare în " + title} onClick={() => scroll(-1)}><ChevronLeft size={16} /></button>
        <button type="button" aria-label={"Produse următoare în " + title} onClick={() => scroll(1)}><ChevronRight size={16} /></button>
      </div>}
      <ul ref={strip} className="merch-strip" aria-label={"Ordinea produselor în " + title}>
        {cards.map((card, index) => <li className="merch-item" key={card.key} data-dragging={dragging === card.key}
          data-insert={target?.key === card.key ? (target.after ? "after" : "before") : undefined}
          onDragOver={event => {
            if (!dragging || dragging === card.key) return;
            event.preventDefault();
            const rect = event.currentTarget.getBoundingClientRect();
            insertAt({ key: card.key, after: event.clientX >= rect.left + rect.width / 2 });
          }}
          onDrop={event => {
            event.preventDefault();
            if (dragging && target && target.key !== dragging) {
              const others = cards.filter(item => item.key !== dragging);
              const position = others.findIndex(item => item.key === target.key);
              if (position !== -1) reposition(dragging, position + Number(target.after));
            }
            setDragging(undefined);
            insertAt(undefined);
          }}>
          <div className="merch-card-controls">
            {can && <button type="button" className="merch-grip" draggable
              aria-label={"Ordonează " + card.name + " cu săgețile stânga și dreapta"}
              onKeyDown={event => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                reposition(card.key, Math.min(cards.length - 1, Math.max(0, index + (event.key === "ArrowLeft" ? -1 : 1))));
              }}
              onDragStart={event => {
                event.dataTransfer.setData("text/plain", card.key);
                event.dataTransfer.effectAllowed = "move";
                setDragging(card.key);
                showMenu(undefined);
              }}
              onDragEnd={() => { setDragging(undefined); insertAt(undefined); }}>
              <GripVertical size={15} /></button>}
            <button type="button" aria-label={"Acțiuni pentru " + card.name} aria-expanded={menu === card.key}
              onClick={() => showMenu(menu === card.key ? undefined : card.key)}><MoreHorizontal size={17} /></button>
          </div>
          <MerchandisingCard card={card} site={site} />
          {menu === card.key && <div className="merch-card-menu">
            <Link href={"/operatiuni/produse/" + card.id}>Deschide în KM0 <ArrowUpRight size={13} /></Link>
            {card.websitePath && <a href={site + card.websitePath} target="_blank" rel="noreferrer">Vezi pe website <ArrowUpRight size={13} /></a>}
            {can && <>
              <button type="button" disabled={index === 0} onClick={() => reposition(card.key, 0)}>Mută la început</button>
              <button type="button" disabled={index === cards.length - 1} onClick={() => reposition(card.key, cards.length - 1)}>Mută la sfârșit</button>
              <button type="button" className="merch-remove" onClick={() => {
                if (confirm("Elimini asocierea cu „" + card.name + "” din grupul „" + title + "”?")) {
                  change(cards.filter(item => item.key !== card.key));
                  showMenu(undefined);
                }
              }}>Elimină asocierea</button>
            </>}
          </div>}
        </li>)}
        {can && <li className="merch-add-slot">
          <button className="merch-add" type="button" onClick={add} aria-label={"Adaugă produse în " + title}><Plus size={24} /> Adaugă produse</button>
        </li>}
      </ul>
      {!cards.length && !can && <p className="merch-empty">Grupul este gol.</p>}
    </div>
  </section>;
}

function MerchandisingPreview({ data, current, draft, site, close }: {
  data: Workspace; current: Record<Group, Card[]>; draft: boolean; site: string; close: () => void;
}) {
  const [proposed, setProposed] = useState(draft);
  return <VariantDialog wide title="Previzualizează recomandările" close={close}>
    <div className="merch-dialog">
      {draft && <div className="merch-dialog-tools">
        <button type="button" aria-pressed={proposed} onClick={() => setProposed(true)}>Modificări nesalvate</button>
        <button type="button" aria-pressed={!proposed} onClick={() => setProposed(false)}>Configurația salvată</button>
      </div>}
      <p>{proposed ? "Această ordine este nesalvată." : data.preview ? "Configurația salvată pentru pagina demonstrativă a magazinului." :
        "Configurația salvată în catalog. Produsul așteaptă o pagină de magazin care să afișeze aceste recomandări."}</p>
      {(Object.keys(sections) as Group[]).map(group => {
        const cards = proposed ? current[group] : data[group];
        const visible = data.preview ? cards.filter(card => card.demoRecommendation) : cards;
        const omitted = cards.filter(card => !visible.includes(card));
        return <section className="merch-preview" key={group}>
          <h3>{sections[group].title}</h3>
          {visible.length ? <ol className="merch-strip">{visible.map(card => <li className="merch-item" key={card.key}>
            <MerchandisingCard card={card} site={site} />
          </li>)}</ol> : <p>Grupul este gol în această previzualizare.</p>}
          {omitted.length > 0 && <p>Produse fără proiecție în pagina demonstrativă. {omitted.map(card => card.name).join(", ")}.</p>}
        </section>;
      })}
    </div>
  </VariantDialog>;
}
