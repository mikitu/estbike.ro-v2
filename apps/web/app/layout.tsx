import type { Metadata } from "next";
import "@fontsource/barlow-condensed/700-italic.css";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource/roboto-condensed/400.css";
import "@fontsource/roboto-condensed/600.css";
import "@fontsource/roboto-condensed/700.css";
import "@fontsource/kalam/400.css";
import "./globals.css";
import { Header } from "../components/header";
import { Footer } from "../components/footer";

const description = "Echipamente moto și velo, trasee, ghiduri și comunitate. Descoperă următoarea ta aventură cu Est Bike Adventure.";

export const metadata: Metadata = {
  metadataBase: new URL("https://estbike.ro"),
  title: { default: "Est Bike Adventure | Două roți. Zero limite.", template: "%s | Est Bike Adventure" },
  description,
  openGraph: {
    type: "website",
    locale: "ro_RO",
    siteName: "Est Bike Adventure",
    title: "Est Bike Adventure | Două roți. Zero limite.",
    description,
    images: [{ url: "/assets/hero/moto-apus.webp", alt: "Motociclist de adventure pe un traseu montan, la apus" }],
  },
  icons: { icon: "/assets/brand/munte.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ro">
      <body>
        <a className="skip-link" href="#continut">Sari la conținut</a>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
