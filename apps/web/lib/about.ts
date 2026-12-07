import { universeHref, universes, type UniverseId } from "./adventure";

// Text editorial preliminar, de confirmat înainte de publicarea comercială.
export const aboutContent = {
  title: "Despre noi — Pasiune pentru aventură | EST BIKE ADVENTURE",
  description: "Descoperă povestea EST BIKE ADVENTURE, valorile noastre și cele cinci universuri de aventură: Moto, Biciclete, ATV & SSV, Snow și Water & Marine.",
  hero: {
    headline: ["EST BIKE", "ADVENTURE"],
    text: ["Mai mult decât un magazin online.", "O comunitate pentru pasionații de aventură."],
    image: "hero/about-hero.webp",
    imageAlt: "Portret de brand generat al lui Buster în echipament moto negru-portocaliu, așezat pe stânci, cu munții la apus în fundal",
  },
  pillars: [
    { icon: "mountain", title: universes.length + " Universuri de aventură", lines: ["Moto, Biciclete, ATV & SSV,", "Snow și Marine"] },
    { icon: "package", title: "Echipamente și accesorii", lines: ["Branduri de top, produse", "selecționate"] },
    { icon: "users", title: "Comunitate activă", lines: ["Pasionați, experiențe", "și povești reale"] },
    { icon: "pin", title: "Trasee & destinații", lines: ["Idei, ghiduri și inspirație", "pentru următoarea aventură"] },
    { icon: "shield", title: "Suport dedicat", lines: ["Consultanță și recomandări", "de la pasionați, pentru pasionați"] },
  ],
  story: [
    "EST BIKE ADVENTURE s-a născut din pasiunea pentru libertate, explorare și tehnologie. Am pornit cu un scop simplu: să adunăm într-un singur loc echipamentele, accesoriile și inspirația de care ai nevoie pentru orice aventură — pe două roți, patru roți, pe zăpadă sau pe apă.",
    "Credem în echipamente de calitate, informații corecte și o comunitate autentică, unde experiențele se împărtășesc și pasiunile se transformă în noi aventuri.",
  ],
  values: [
    { icon: "target", title: "Pasiune", lines: ["Pentru aventură, mișcare", "și locuri noi."] },
    { icon: "gem", title: "Calitate", lines: ["Selectăm echipamente fiabile", "și branduri de încredere."] },
    { icon: "users", title: "Comunitate", lines: ["Susținem și promovăm", "spiritul de aventură."] },
    { icon: "leaf", title: "Responsabilitate", lines: ["Respect pentru natură", "și mediul înconjurător."] },
  ],
  manifesto: {
    headline: ["Orice teren.", "Orice anotimp.", "Zero limite."],
    text: "Te invităm să descoperi universul EST BIKE ADVENTURE, să explorezi, să te echipezi corect și să faci parte dintr-o comunitate care trăiește aventura la maximum.",
    image: "community/about-manifesto-banner.webp",
    imageAlt: "Panoramă montană cu versanți împăduriți și lumină portocalie de apus",
    action: { text: "Hai în comunitatea noastră", href: "/#comunitate" },
  },
} as const;

const storyPhotos: Record<UniverseId, { image: string; alt: string; position: string }> = {
  moto: { image: "disciplines/moto-adventure.webp", alt: "Motociclist de adventure pe o potecă de munte", position: "53%" },
  velo: { image: "disciplines/velo-mtb.webp", alt: "Ciclist MTB pe o potecă prin pădure", position: "57%" },
  "atv-ssv": { image: "universes/atv-ssv.webp", alt: "SSV cu detalii portocalii pe teren accidentat", position: "60%" },
  snow: { image: "universes/snow.webp", alt: "Snowmobil și pilot într-un peisaj alpin", position: "56%" },
  marine: { image: "disciplines/marine-jet-ski.webp", alt: "Jet ski negru și portocaliu pe un lac", position: "54%" },
};

export const aboutGallery = universes.map(({ slug, name }) => ({
  slug,
  name,
  href: universeHref(slug),
  ...storyPhotos[slug],
}));
