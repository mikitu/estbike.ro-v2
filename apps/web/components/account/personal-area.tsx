import Link from "next/link";
import { ArrowRight, ChevronDown, UserRound } from "lucide-react";
import { accountLinks, accountPath, type AccountLinkKey } from "../../lib/account-navigation";
import { garagePath } from "../../lib/service/config";
import { Photo } from "../visuals";
import { AccountNavigationLinks } from "./account-links";

const groups = [
  { label: "Cont", links: ["dashboard", "garage", "settings"] },
  { label: "Cumpărături", links: ["orders", "favorites", "kits"] },
  { label: "Adventure Club", links: ["membership", "rewards", "events", "routes", "club"] },
] as const satisfies readonly { label: string; links: readonly AccountLinkKey[] }[];

const garageGroup = {
  label: "Garaj",
  links: ["vehicles", "appointments", "maintenance", "history", "documents", "compatibility", "offers"],
} as const satisfies { label: string; links: readonly AccountLinkKey[] };

function PersonalNavigation({ pathname }: { pathname: string }) {
  const inGarage = pathname === garagePath || pathname.startsWith(garagePath + "/");
  const sections = inGarage ? [groups[0], garageGroup, ...groups.slice(1)] : groups;
  return <nav className="personal-navigation" aria-label="Secțiunile contului">
    {sections.map(({ label, links }) => <div className="personal-nav-group" key={label}>
      <p>{label}</p>
      <AccountNavigationLinks items={links} pathname={pathname} />
    </div>)}
  </nav>;
}

export function PersonalArea({ pathname = accountPath, title, description, photo, actions, children, headingPrefix }: {
  pathname?: string;
  title: string;
  description?: string;
  photo?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  headingPrefix?: React.ReactNode;
}) {
  return <main className="shell personal-area" id="continut">
    <aside className="site-panel personal-sidebar">
      <Link className="personal-identity" href={accountPath}><UserRound aria-hidden="true" />Contul meu</Link>
      <div className="personal-desktop-nav"><PersonalNavigation pathname={pathname} /></div>
      <details className="personal-mobile-nav" key={pathname}>
        <summary>Meniu cont <ChevronDown aria-hidden="true" /></summary>
        <PersonalNavigation pathname={pathname} />
      </details>
    </aside>
    <div className="personal-content">
      <header className={photo ? "personal-heading personal-heading-visual site-panel" : "personal-heading"}>
        {photo && <Photo file={photo} sizes="(max-width: 760px) 92vw, 70vw" />}
        {headingPrefix}
        <h1 className="site-page-title">{title}</h1>
        {description && <p>{description}</p>}
        {actions && <div className="personal-actions">{actions}</div>}
      </header>
      {children}
    </div>
  </main>;
}

export function PersonalShortcut({ destination, description }: { destination: AccountLinkKey; description: string }) {
  const { href, label, Icon } = accountLinks[destination];
  return <Link href={href} className="site-panel personal-shortcut">
    <span className="personal-icon"><Icon aria-hidden="true" /></span>
    <span><strong>{label}</strong><span>{description}</span></span>
    <ArrowRight aria-hidden="true" />
  </Link>;
}
