import type { Metadata } from "next";
import { AdventureClubLanding, clubHeroImage } from "../../components/club/club-landing";
import { clubPath } from "../../lib/club/navigation";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import "./club.css";

const title="Adventure Club — Comunitate, experiențe și recompense";
const description="Descoperă comunitatea EST BIKE ADVENTURE, experiențele și beneficiile ilustrative din universurile Moto, Biciclete, ATV & SSV, Snow și Marine.";
export const metadata:Metadata={
  title,description,alternates:{canonical:clubPath},robots:{index:false,follow:true},
  openGraph:{title,description,url:clubPath,locale:"ro_RO",images:[{url:"/assets/"+clubHeroImage}]},
};

export default async function AdventureClubPage({searchParams}:{searchParams:SearchParams}){
  const params=await searchParams;
  const {universe}=editorialQuery(params);
  return <AdventureClubLanding universe={universe} source={params.sursa==="my-garage"?"my-garage":undefined} />;
}
