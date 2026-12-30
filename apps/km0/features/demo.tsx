"use client";

import { type FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, LogOut, Mail, Search } from "lucide-react";
import { Entry, Wordmark } from "../components/entry";
import { records, type SectionId, sections, type Status, statusOptions } from "../lib/demo";

function SignIn({ onEnter }: { onEnter: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [link, setLink] = useState<string | null>(null);

  function requestLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLink(email.trim());
  }

  return (
    <Entry badge="DEMO">
        {!link ? (
          <section className="sign-in" aria-labelledby="login-title">
            <h1 id="login-title">Intră în KM0</h1>
            <p>Primești un link de acces pe adresa de e-mail de serviciu.</p>
            <form onSubmit={requestLink}>
              <label htmlFor="email">Adresa de e-mail</label>
              <div className="email-field"><Mail size={18} aria-hidden="true" /><input id="email" type="email" autoComplete="email" value={email} required placeholder="nume@estbike.ro" onChange={(event) => setEmail(event.target.value)} /></div>
              <button className="primary" type="submit">Cere linkul de acces <ArrowRight size={18} aria-hidden="true" /></button>
            </form>
            <p className="demo-note">Mod demo. Folosește o adresă fictivă. Linkul apare aici.</p>
          </section>
        ) : (
          <section className="sign-in" aria-labelledby="link-title">
            <span className="mail-icon"><Mail size={24} aria-hidden="true" /></span>
            <h1 id="link-title" tabIndex={-1} ref={(element) => element?.focus()}>Linkul tău de acces</h1>
            <p>Acces demonstrativ pentru <strong>{link}</strong>.</p>
            <button className="primary" onClick={() => onEnter(link)}>Deschide KM0 <ArrowRight size={18} aria-hidden="true" /></button>
            <button className="text-button" onClick={() => setLink(null)}><ArrowLeft size={16} aria-hidden="true" /> Schimbă adresa de e-mail</button>
          </section>
        )}
    </Entry>
  );
}

const groups = ["General", "Comerț și service", "Adventure"] as const;
const summarySections = ["vehicles", "service", "orders"] as const;

function Dashboard({ email, onExit }: { email: string; onExit: () => void }) {
  const [sectionId, setSectionId] = useState<SectionId>("overview");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [updates, setUpdates] = useState<Record<string, Status>>({});
  const section = sections.find(({ id }) => id === sectionId) ?? sections[0];
  const allRecords = records[sectionId].map((item) => ({ ...item, status: updates[item.id] ?? item.status }));
  const filters = [...new Set(allRecords.map(({ status }) => status))];
  const term = query.trim().toLocaleLowerCase("ro");
  const matching = allRecords.filter((item) =>
    (!term || [item.name, item.id, item.context].some((value) => value.toLocaleLowerCase("ro").includes(term))));
  const rows = matching.filter(item=>!filter||item.status===filter);
  const activeItem = allRecords.find(({ id }) => id === selected);

  function navigate(id: SectionId, recordId?: string) {
    setSectionId(id);
    setQuery("");
    setFilter("");
    setSelected(recordId ?? null);
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <div className="sidebar-brand"><Wordmark /></div>
        <nav aria-label="Secțiuni KM0">
          {groups.map((group) => <div className="nav-group" key={group}>
            <h2>{group}</h2>
            {sections.filter((item) => item.group === group).map(({ id, name, icon: Icon }) => (
              <button key={id} className={id === sectionId ? "nav-link current" : "nav-link"} aria-current={id === sectionId ? "page" : undefined} onClick={() => navigate(id)}>
                <Icon size={17} aria-hidden="true" />{name}
              </button>
            ))}
          </div>)}
        </nav>
      </aside>
      <main className="panel">
        <header className="toolbar"><span className="demo-tag">DATE DEMO</span><span className="user-email">{email}</span><button className="text-button" onClick={onExit}><LogOut size={16} aria-hidden="true" /> Ieși din cont</button></header>
        <div className="panel-content">
          <div className="panel-title"><h1>{section.name}</h1><p>{section.action}</p></div>
          {sectionId === "overview" ? <>
            <div className="summary-cards">
              {summarySections.map((id) => {
                const item = sections.find((entry) => entry.id === id)!;
                const count = records[id].filter((record) => (updates[record.id] ?? record.status) === "Nou").length;
                return <button className="summary-card" key={id} onClick={() => navigate(id)}>
                  <span><item.icon size={19} aria-hidden="true" /><ArrowUpRight size={16} aria-hidden="true" /></span>
                  <strong>{count}</strong><span>{id === "vehicles" ? "Cereri de ofertă noi" : id === "service" ? "Solicitări service noi" : "Comenzi noi"}</span>
                </button>;
              })}
            </div>
            <section className="table-card activity">
              <h2>Solicitări recente</h2>
              {(["service", "vehicles", "orders"] as const).map((id) => {
                const item = records[id][0];
                return <button className="record" onClick={() => navigate(id, item.id)} key={id}>
                  <span><strong>{item.name}</strong><small>{item.id} · {item.context}</small></span>
                  <span className="status">{updates[item.id] ?? item.status}</span><ChevronRight aria-hidden="true" size={17} />
                </button>;
              })}
            </section>
          </> : (
            <div className="section-layout">
              <section className="table-card" aria-label={section.name}>
                <div className="list-tools">
                  <label className="search"><Search size={17} aria-hidden="true" /><input type="search" placeholder="Caută după nume sau cod" aria-label="Caută în secțiune" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
                  <select aria-label="Filtrează după status" value={filter} onChange={(event) => setFilter(event.target.value)}>
                    <option value="">Toate statusurile ({matching.length})</option>
                    {filters.map(status=>{
                      const count=matching.filter(item=>item.status===status).length;
                      return <option key={status} value={status} disabled={!count}>{status} ({count})</option>;
                    })}
                  </select>
                </div>
                {rows.map((item) => <button className="record" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)} key={item.id}>
                  <span><strong>{item.name}</strong><small>{item.id} · {item.context}</small></span>
                  <span className="status">{item.status}</span><ChevronRight aria-hidden="true" size={17} />
                </button>)}
                {rows.length === 0 && <p className="empty">Nicio înregistrare nu corespunde filtrelor.</p>}
              </section>
              {activeItem && <section className="table-card details" aria-label="Detalii înregistrare">
                <button className="text-button" onClick={() => setSelected(null)}><ArrowLeft size={16} aria-hidden="true" /> Închide detaliile</button>
                <small className="record-id">{activeItem.id}</small>
                <h2>{activeItem.name}</h2><p>{activeItem.context}</p>
                {statusOptions.some((status) => status === activeItem.status) ? (
                  <label className="status-picker">Status
                    <select value={activeItem.status} onChange={(event) => {
                      const status = statusOptions.find((option) => option === event.target.value);
                      if (status) {
                        setUpdates((current) => ({ ...current, [activeItem.id]: status }));
                        setFilter("");
                      }
                    }}>
                      {statusOptions.map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                ) : <span className="status"><Check size={14} aria-hidden="true" /> {activeItem.status}</span>}
              </section>}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function Home() {
  const [email, setEmail] = useState<string | null>(null);
  return email ? <Dashboard email={email} onExit={() => setEmail(null)} /> : <SignIn onEnter={setEmail} />;
}
