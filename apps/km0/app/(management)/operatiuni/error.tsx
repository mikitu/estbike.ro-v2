"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="panel-content">
    <section className="table-card message">
      <h1>KM0 nu a putut deschide panoul</h1>
      <p>Verifică dacă API-ul local este disponibil și încearcă din nou.</p>
      <button className="action-button" onClick={reset}>Reîncearcă</button>{" "}<Link href="/">Înapoi la acces</Link>
    </section>
  </main>;
}
