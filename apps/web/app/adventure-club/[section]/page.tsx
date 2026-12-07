import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PersonalArea } from "../../../components/account/personal-area";
import { CommunityGallery } from "../../../components/club/club-landing";
import { ClubMembershipActivation, ClubPersonalView } from "../../../components/club/club-personal";
import { clubHref, clubSections, type ClubSection } from "../../../lib/club/navigation";
import { journalPath } from "../../../lib/editorial/links";
import "../../cont/personal-area.css";
import "../club.css";

type Props={params:Promise<{section:string}>};

function sectionFor(value:string):ClubSection{
  if(!Object.hasOwn(clubSections,value))notFound();
  return value as ClubSection;
}

export function generateStaticParams(){return Object.keys(clubSections).map(section=>({section}));}
export async function generateMetadata({params}:Props):Promise<Metadata>{
  return {title:clubSections[sectionFor((await params).section)]+" | Adventure Club",robots:{index:false,follow:false}};
}

export default async function ClubSectionPage({params}:Props){
  const section=sectionFor((await params).section);
  if(section==="comunitate")return <main id="continut" className="club-page">
    <section className="club-wrap club-community-page">
      <Link className="club-button club-outline" href={clubHref()}>Înapoi la Adventure Club</Link>
      <h1 className="club-section-title">Comunitatea noastră</h1>
      <p>Imagini ilustrative din cele cinci universuri EST BIKE și povești din Adventure Hub.</p>
      <CommunityGallery all />
      <Link className="club-button club-outline" href={journalPath}>Citește poveștile din Adventure Hub</Link>
    </section>
  </main>;
  return <PersonalArea pathname={clubHref(section)} title={clubSections[section]}>
    <Link className="club-return" href={clubHref()}>← Adventure Club</Link>
    {section==="inscriere"?<ClubMembershipActivation />:<ClubPersonalView section={section} />}
  </PersonalArea>;
}
