"use client";

import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import type { NavigationMenu } from "../lib/navigation-menus";
import { ModalFrame } from "./modal-frame";
import { useMediaQuery } from "./use-media-query";
import { Photo } from "./visuals";
import "./navigation-mega-menu.css";

function MenuContent({ menu, pathname }: { menu: NavigationMenu; pathname: string }) {
  return (
    <div className="account-menu-content navigation-menu-content">
      <div className="account-menu-main">
        <div className="account-intro navigation-menu-intro">
          <Photo file={menu.image} sizes="(max-width: 600px) 95vw, 720px" />
          <span className="account-avatar"><menu.Icon aria-hidden="true" /></span>
          <div><h2>{menu.title}</h2><p>{menu.description}</p></div>
        </div>
        <ul className="account-feature-grid navigation-menu-grid">
          {menu.cards.map(({ href, name, description, Icon, image }) => (
            <li key={href}>
              <Link className="account-feature" href={href} aria-current={pathname === href ? "page" : undefined}>
                <div className="account-feature-photo"><Photo file={image} sizes="(max-width: 640px) 45vw, 250px" /></div>
                <div className="account-feature-info">
                  <h3><Icon aria-hidden="true" />{name}</h3>
                  <p>{description}</p>
                  <ArrowRight className="account-feature-arrow" aria-hidden="true" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="account-quick-nav navigation-menu-quick">
        <nav aria-label={menu.name + " — " + menu.shortcutTitle}>
          <h3>{menu.shortcutTitle}</h3>
          {menu.shortcuts.map(({ name, href, Icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              <Icon aria-hidden="true" /><span>{name}</span>
            </Link>
          ))}
        </nav>
        {menu.groups && (
          <div className="navigation-menu-groups">
            <h3>{menu.groups.title}</h3>
            {menu.groups.items.map(group => (
              <details key={group.name}>
                <summary>{group.name}<ChevronDown aria-hidden="true" /></summary>
                <ul>
                  {group.links.map(({ name, href }) => <li key={name}><Link href={href}>{name}</Link></li>)}
                </ul>
              </details>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function NavigationMegaMenu({ menu, pathname, close }: { menu: NavigationMenu; pathname: string; close: () => void }) {
  const mobile = useMediaQuery("(max-width: 950px)");
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobile) panel.current?.querySelector<HTMLAnchorElement>("a")?.focus({ preventScroll: true });
  }, [mobile, menu.id]);

  useEffect(() => {
    if (!mobile) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [mobile]);

  if (mobile) return (
    <ModalFrame title={menu.name} id={menu.id} className="account-mobile-drawer navigation-mobile-drawer" close={close}>
      <MenuContent menu={menu} pathname={pathname} />
    </ModalFrame>
  );

  return (
    <div className="account-mega-menu navigation-mega-menu" ref={panel} id={menu.id} role="region" aria-label={menu.name}>
      <MenuContent menu={menu} pathname={pathname} />
    </div>
  );
}
