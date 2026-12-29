import Link from "next/link";
import { ArrowLeft, Eye, MapPin, Route } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink } from "../../components/actions";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { publicationLabels, universeLabels, type AdventureRecord } from "./config";
import { adventureAsset, RomanianDate } from "./forms";
import "./place-editor.css";

export function PlaceEditor({
  record,
  kind,
  path,
  children,
  tab,
}: {
  record?: AdventureRecord;
  kind: "destination" | "route";
  path: string;
  children: ReactNode;
  tab?: string;
}) {
  const destination = kind === "destination";
  const registry = destination ? "Destinații" : "Trasee";
  const Icon = destination ? MapPin : Route;
  const title = record?.title ?? (destination ? "Destinație nouă" : "Traseu nou");
  const base = path + "/" + (record?.id ?? "nou");
  return (
    <div className="entity-editor place-editor" key={base + "-" + tab}>
      <nav className="editor-crumb" aria-label="Fir de navigare">
        <Link href="/operatiuni/adventure-hub">Adventure Hub</Link> / <Link href={path}>{registry}</Link> / {title}
      </nav>
      <header className="editor-head">
        <span className="editor-symbol">
          <Icon />
        </span>
        <div>
          <h1>{title}</h1>
          {record && (
            <div className="editor-meta">
              <strong data-publication={record.publication}>{publicationLabels[record.publication]}</strong>
              {record.isDemo && <span>Date demonstrative</span>}
              {record.editorialConcept && (
                <span>{destination ? "Propunere editorială" : "Propunere de itinerariu"}</span>
              )}
              <span>{record.universes.map((id) => universeLabels[id]).join(" · ")}</span>
              <small>{RomanianDate(record.updatedAt)}</small>
            </div>
          )}
        </div>
        <div className="adventure-actions">
          {record?.hero && <DashboardThumbnail src={adventureAsset(record.hero.reference, record.hero.id)} />}
          {record && tab !== "previzualizare" && (
            <ActionLink href={base + "?tab=previzualizare"}>
              <Eye size={16} />
              Previzualizează
            </ActionLink>
          )}
          <ActionLink href={path}>
            <ArrowLeft size={16} />
            Înapoi la registru
          </ActionLink>
        </div>
      </header>
      {children}
    </div>
  );
}
