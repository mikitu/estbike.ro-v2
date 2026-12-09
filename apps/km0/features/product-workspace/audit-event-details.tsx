import Link from "next/link";
import {
  ArrowUpRight, CalendarClock, CircleHelp, FileText, History, Image, Layers3, Link2, Package, Settings2, Tags, UserRound,
  type LucideIcon,
} from "lucide-react";
import { ValueList } from "../../components/management";
import type { Tab, Workspace } from "./types";

const categories = {
  identity: { title: "Identitate", icon: Package, tab: "general" },
  specifications: { title: "Specificații și atribute", icon: Settings2, tab: "specificatii" },
  media: { title: "Imagini și media", icon: Image, tab: "media" },
  variants: { title: "Variante SKU", icon: Layers3, tab: "sku" },
  pricing: { title: "Prețuri", icon: Tags, tab: "preturi" },
  inventory: { title: "Stocuri", icon: Package, tab: "stocuri" },
  relations: { title: "Produse asociate", icon: Link2, tab: "asociate" },
  fitment: { title: "Compatibilitate", icon: Link2, tab: "compatibilitate" },
  publishing: { title: "SEO și publicare", icon: FileText, tab: "publicare" },
  other: { title: "Alte operațiuni", icon: History },
} satisfies Record<string, { title: string; icon: LucideIcon; tab?: Tab }>;
type Category = keyof typeof categories;

const actions: Record<string, { title: string; category: Category }> = {
  "catalogue.product.create": { title: "Produs creat", category: "identity" },
  "catalogue.product.update": { title: "Identitate actualizată", category: "identity" },
  "catalogue.product.identity": { title: "Identitate și descriere actualizate", category: "identity" },
  "catalogue.product.specifications": { title: "Specificații tehnice actualizate", category: "specifications" },
  "catalogue.product.filterAttributes": { title: "Atribute de filtrare actualizate", category: "specifications" },
  "catalogue.product.upload": { title: "Operațiune de încărcare a imaginii", category: "media" },
  "catalogue.product.media": { title: "Galerie actualizată", category: "media" },
  "catalogue.product.media.import": { title: "Fotografii originale importate", category: "media" },
  "catalogue.product.relations": { title: "Produse asociate actualizate", category: "relations" },
  "catalogue.product.variantOption": { title: "Denumirea opțiunii SKU actualizată", category: "variants" },
  "catalogue.variant.options": { title: "Opțiuni SKU actualizate", category: "variants" },
  "catalogue.variant.create": { title: "SKU adăugat", category: "variants" },
  "catalogue.variant.batch": { title: "Variante SKU adăugate", category: "variants" },
  "catalogue.product.colours": { title: "Culori pentru filtrare actualizate", category: "variants" },
  "compatibility.configure": { title: "Tip de compatibilitate actualizat", category: "fitment" },
  "compatibility.review": { title: "Compatibilitate evaluată", category: "fitment" },
  "compatibility.archive": { title: "Regulă de compatibilitate arhivată", category: "fitment" },
  "pricing.price.record": { title: "Preț înregistrat", category: "pricing" },
  "inventory.adjust": { title: "Ajustare de stoc înregistrată", category: "inventory" },
  "catalogue.product.seo": { title: "Configurație SEO actualizată", category: "publishing" },
  "catalogue.product.publish": { title: "Produs publicat în catalog", category: "publishing" },
  "catalogue.product.unpublish": { title: "Produs retras din catalog", category: "publishing" },
};

export const auditDate = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Bucharest",
});
const auditDay = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Europe/Bucharest" });
export const auditDayLabel = new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeZone: "Europe/Bucharest" });

export function calendarDay(date: Date, shift = 0) {
  const day = auditDay.format(date);
  if (!shift) return day;
  const shifted = new Date(day + "T12:00:00Z");
  shifted.setUTCDate(shifted.getUTCDate() + shift);
  return auditDay.format(shifted);
}

type AuditItem = Workspace["history"][number];
export function eventPresentation(event: AuditItem, position: number) {
  const presentation = actions[event.action] ?? { title: "Operațiune înregistrată", category: "other" as const };
  const category: { title: string; icon: LucideIcon; tab?: Tab } = categories[presentation.category];
  const date = new Date(event.at);
  return { ...event, ...presentation, section: category.title, icon: category.icon, tab: category.tab,
    date, day: calendarDay(date), position };
}
export type AuditEvent = ReturnType<typeof eventPresentation>;

export function AuditEventDetails({ event, productId }: { event: AuditEvent; productId: string }) {
  const Icon = event.icon;
  return <section className="pim-card audit-detail" aria-label="Detaliile evenimentului selectat">
    <header>
      <div className="audit-heading"><span className="audit-icon"><Icon size={22} /></span><h2>{event.title}</h2></div>
    </header>
    <div className="audit-meta">
      <span><UserRound size={15} aria-hidden="true" /> {event.actor}</span>
      <span><CalendarClock size={15} aria-hidden="true" /> <time dateTime={event.at}>{auditDate.format(event.date)}</time></span>
      <span><CircleHelp size={15} aria-hidden="true" /> Sursă indisponibilă</span>
    </div>
    <div className="audit-detail-box">
      <h3>Rezumatul modificării</h3>
      <p>{event.title}. Acest eveniment a fost înregistrat fără detalii extinse.</p>
    </div>
    <div className="audit-detail-box">
      <h3>Comparație valori</h3>
      <p>Valorile anterioare nu sunt disponibile pentru acest eveniment.</p>
    </div>
    <div className="audit-detail-grid">
      <section className="audit-detail-box">
        <h3>Detalii tehnice</h3>
        <ValueList fields={[["Secțiune", event.section], ["Acțiune înregistrată", <code key="action">{event.action}</code>]]} />
      </section>
      <section className="audit-detail-box">
        <h3>Context</h3>
        <p>Eveniment înregistrat în istoricul acestui produs.</p>
        <p>Entitatea exactă și identificatorul evenimentului lipsesc din extrasul API.</p>
      </section>
    </div>
    {event.tab && <footer><Link className="pim-button" href={"/operatiuni/produse/" + productId + "?tab=" + event.tab}>
      Deschide {event.section} <ArrowUpRight size={15} />
    </Link></footer>}
  </section>;
}
