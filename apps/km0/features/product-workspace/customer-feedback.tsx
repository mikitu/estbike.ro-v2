"use client";

import { PaginationControls } from "../../components/pagination";
import { useId, useState, type ReactNode } from "react";
import { ArrowUpRight, CircleHelp, Eye, MessageCircle, Search, Star } from "lucide-react";
import { DataTable } from "../../components/management";
import { normalizeMediaSearch } from "./media-data";
import type { Workspace } from "./types";
import { VariantDialog } from "./variant-dialog";
import "./customer-feedback.css";

type Review = Workspace["reviews"][number];
type Question = Workspace["questions"][number];
type View = "reviews" | "questions";
type Detail = { kind: "review"; value: Review } | { kind: "question"; value: Question } | { kind: "preview" };
const sample = "Conținut demonstrativ";
const ratingText = (value: number) => new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(value);

function Stars({ value }: { value: number }) {
  return <span className="product-feedback-stars" role="img" aria-label={ratingText(value) + " din 5 stele"}>
    {[1,2,3,4,5].map(level => <Star key={level} size={16} fill={value >= level ? "currentColor" : "none"} aria-hidden="true" />)}
  </span>;
}

function DemoContent({ children }: { children: ReactNode }) {
  return <span className="product-feedback-demo">{children}</span>;
}

export function CustomerFeedback({ data }: { data: Workspace }) {
  const [view, setView] = useState<View>("reviews");
  const [search, setSearch] = useState("");
  const [rating, setRating] = useState("");
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const [detail, open] = useState<Detail>();
  const group = useId();
  const query = normalizeMediaSearch(search);
  const isReview = view === "reviews";
  const reviews = data.reviews.filter(review => (!rating || review.rating === Number(rating)) &&
    normalizeMediaSearch(review.title + " " + review.text).includes(query));
  const questions = data.questions.filter(question => normalizeMediaSearch(question.question + " " + question.answer).includes(query));
  const total = isReview ? reviews.length : questions.length;
  const start = page * size;
  const exampleCount = isReview ? data.reviews.length : data.questions.length;
  const count = new Intl.NumberFormat("ro-RO").format(data.count);
  const hasDemo = data.count > 0 || data.reviews.length > 0 || data.questions.length > 0;
  const rows = isReview ? reviews.slice(start, start + size).map((review, offset) => ({
    key: review.title + (start + offset),
    cells: [
      <div key="review" className="product-feedback-content"><strong>{review.title}</strong><p>{review.text}</p></div>,
      <div key="rating"><Stars value={review.rating} /><span>{review.rating} / 5</span></div>,
      <DemoContent key="source">Exemplu importat</DemoContent>,
      <button key="detail" type="button" onClick={() => open({ kind: "review", value: review })} aria-label={"Vezi recenzia " + review.title}>Detalii</button>,
    ],
  })) : questions.slice(start, start + size).map((question, offset) => ({
    key: question.question + (start + offset),
    cells: [
      <div key="question" className="product-feedback-content"><strong>{question.question}</strong></div>,
      <div key="answer" className="product-feedback-content"><p>{question.answer || "Răspuns indisponibil"}</p></div>,
      <DemoContent key="source">Exemplu importat</DemoContent>,
      <button key="detail" type="button" onClick={() => open({ kind: "question", value: question })} aria-label={"Vezi întrebarea " + question.question}>Detalii</button>,
    ],
  }));
  function switchView(next: View) {
    setView(next); setPage(0); setSearch(""); setRating("");
  }
  return <div className="product-feedback">
    <section className="pim-card product-feedback-overview">
      <header>
        <div className="product-feedback-heading"><span className="product-feedback-icon"><Star size={24} /></span><div>
          <h2>Recenzii și întrebări</h2><p>Consultă evaluarea importată și exemplele de feedback ale produsului.</p>
        </div></div>
        {data.preview && <button type="button" onClick={() => open({ kind: "preview" })}>
          <Eye size={16} /> Previzualizare publică <ArrowUpRight size={14} />
        </button>}
      </header>
      <div className="product-feedback-summary">
        <div className="product-feedback-aggregate">
          <div className="product-feedback-score">
            <h3>Evaluare demonstrativă importată</h3>
            {data.rating !== null ? <><p><strong>{ratingText(data.rating)}</strong> / 5</p><Stars value={data.rating} /></> :
              <p>Medie indisponibilă</p>}
            <small>{count} evaluări demonstrative</small>
          </div>
          <div className="product-feedback-distribution"><h3>Distribuția evaluărilor</h3>
            <p>Distribuția evaluărilor nu este disponibilă.</p></div>
        </div>
        <div className="product-feedback-count"><span className="product-feedback-icon"><MessageCircle size={22} /></span><div>
          <h3>Recenzii</h3><strong>{data.reviews.length}</strong><small>exemple importate</small>
        </div></div>
        <div className="product-feedback-count"><span className="product-feedback-icon"><CircleHelp size={22} /></span><div>
          <h3>Întrebări</h3><strong>{data.questions.length}</strong><small>exemple importate</small>
        </div></div>
      </div>
    </section>
    <section className="pim-card product-feedback-register">
      <header>
        <div className="product-feedback-switch" role="group" aria-label="Tip de conținut">
          <button type="button" aria-pressed={isReview} aria-controls={group} onClick={() => switchView("reviews")}><Star size={16} /> Recenzii ({data.reviews.length})</button>
          <button type="button" aria-pressed={!isReview} aria-controls={group} onClick={() => switchView("questions")}><CircleHelp size={16} /> Întrebări ({data.questions.length})</button>
        </div>
        {hasDemo && <DemoContent>{sample}</DemoContent>}
      </header>
      <div id={group} aria-label={isReview ? "Exemple de recenzii" : "Exemple de întrebări"}>
        <div className="product-feedback-filters">
          <label><Search size={16} aria-hidden="true" /><input type="search"
            aria-label={isReview ? "Caută în recenzii" : "Caută în întrebări"}
            placeholder={isReview ? "Caută în recenzii după titlu sau conținut…" : "Caută în întrebări și răspunsuri…"}
            value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} /></label>
          {isReview && <select aria-label="Rating" value={rating} onChange={event => { setRating(event.target.value); setPage(0); }}>
            <option value="">Toate ratingurile</option>
            {[5,4,3,2,1].map(level => <option key={level} value={level}>{level} / 5</option>)}
          </select>}
        </div>
        <DataTable columns={isReview ? ["Recenzie", "Rating", "Proveniență", "Acțiuni"] : ["Întrebare", "Răspuns", "Proveniență", "Acțiuni"]}
          rows={rows} emptyTitle={exampleCount > 0 ? "Niciun rezultat" : "Nu există exemple importate"}
          emptyHint={exampleCount > 0 ? "Schimbă căutarea sau filtrul." : "Acest produs nu are conținut demonstrativ pentru selecția curentă."} />
        <PaginationControls label="Paginarea exemplelor" sizes={[10, 25, 50]}
          page={{ offset: start, limit: size, count: rows.length, total }}
          onChange={({ pageNumber, limit }) => { setSize(limit); setPage(pageNumber - 1); }} />
      </div>
      <p className="product-feedback-note">Registrul disponibil în KM0 este pentru consultare. Moderarea, răspunsurile operatorilor și exportul necesită integrarea serviciului de feedback.</p>
    </section>
    {detail && <FeedbackDrawer detail={detail} data={data} close={() => open(undefined)} />}
  </div>;
}

function FeedbackDrawer({ detail, data, close }: { detail: Detail; data: Workspace; close: () => void }) {
  const title = detail.kind === "review" ? "Detalii recenzie" : detail.kind === "question" ? "Detalii întrebare" : "Previzualizare publică";
  return <VariantDialog title={title} close={close}>
    <div className="product-feedback-dialog">
      <DemoContent>{sample}</DemoContent>
      {detail.kind === "review" && <article>
        <h3>{detail.value.title}</h3><Stars value={detail.value.rating} /><p>{detail.value.text}</p>
      </article>}
      {detail.kind === "question" && <article>
        <h3>{detail.value.question}</h3>
        {detail.value.answer && <><h4>Răspuns demonstrativ importat</h4><p>{detail.value.answer}</p></>}
      </article>}
      {detail.kind === "preview" && <>
        <p>Conținutul importat pentru pagina demonstrativă a produsului.</p>
        <section><h3>Recenzii</h3>
          {data.rating !== null && <p>{ratingText(data.rating)} / 5 · {data.count} evaluări demonstrative</p>}
          {data.reviews.map((review,index) => <article key={review.title+index}>
            <h4>{review.title}</h4><Stars value={review.rating} /><p>{review.text}</p>
          </article>)}
        </section>
        <section><h3>Întrebări</h3>{data.questions.map((question,index) => <article key={question.question+index}>
          <h4>{question.question}</h4><p>{question.answer}</p>
        </article>)}</section>
      </>}
    </div>
  </VariantDialog>;
}
