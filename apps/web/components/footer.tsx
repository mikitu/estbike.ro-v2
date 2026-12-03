import Link from "next/link";
import { footerGroups } from "../lib/home";
import { Brand } from "./visuals";
import { NewsletterForm } from "./newsletter-form";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Brand />
          <p>Orice teren. Orice anotimp.<br />Zero limite.</p>
        </div>
        {footerGroups.map((group) => (
          <div className="footer-group" key={group.name}>
            <h2>{group.name}</h2>
            <ul>{group.links.map((link) => <li key={link.name}><Link href={link.href}>{link.name}</Link></li>)}</ul>
          </div>
        ))}
        <div className="social">
          <h2>Urmărește-ne</h2>
          <div>
            <a href="https://www.instagram.com/estbikeadventure/" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.7" r=".7" fill="currentColor" stroke="none" /></svg></a>
            <a href="https://www.facebook.com/estbike.ro/" aria-label="Facebook"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H8V12h2.4V9.8c0-2.4 1.4-3.8 3.6-3.8 1 0 2.1.2 2.1.2v2.4H15c-1.2 0-1.6.8-1.6 1.6V12H16l-.4 2.9h-2.2v7A10 10 0 0 0 22 12Z" /></svg></a>
          </div>
        </div>
        <NewsletterForm />
      </div>
    </footer>
  );
}
