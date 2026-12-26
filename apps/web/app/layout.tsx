import type { Metadata } from "next";
import "@fontsource/barlow-condensed/700-italic.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource/roboto-condensed/400.css";
import "@fontsource/roboto-condensed/600.css";
import "@fontsource/roboto-condensed/700.css";
import "./globals.css";
import "../components/account/personal-area.css";
import { DropdownSearch } from "./dropdown-search";
import { Header } from "../components/header";
import { Footer } from "../components/footer";
import { AccountListSync } from "../components/account/account-list-sync";
import { ShopProvider } from "../components/shop/shop-provider";
import { globalSearchIndex } from "../lib/search";

const description = "Moto, biciclete, ATV și SSV, snowmobile și aventuri pe apă. Pe asfalt, pe munte, pe zăpadă sau pe apă. Aventura începe aici.";

export const metadata: Metadata = {
  metadataBase: new URL("https://estbike.ro"),
  title: { default: "Est Bike Adventure | Orice teren. Orice anotimp. Zero limite.", template: "%s | Est Bike Adventure" },
  description,
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: "ro_RO",
    siteName: "Est Bike Adventure",
    title: "Est Bike Adventure | Orice teren. Orice anotimp. Zero limite.",
    description,
    images: [{ url: "/assets/hero/aventura-orice-anotimp.webp", alt: "Motocicletă, SSV, snowmobil și jet ski în patru peisaje de aventură" }],
  },
  icons: { icon: "/assets/brand/munte.svg" },
};

const searchSuggestions = globalSearchIndex;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ro">
      <body>
        <DropdownSearch />
        <a className="skip-link" href="#continut">Sari la conținut</a>
        <ShopProvider>
          <AccountListSync />
          <Header suggestions={searchSuggestions} />
          {children}
          <Footer />
        </ShopProvider>
      </body>
    </html>
  );
}
