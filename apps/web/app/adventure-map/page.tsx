import { loadArticle } from "../../lib/editorial/api";
import { articlePath } from "../../lib/editorial/links";
import { CollectionMap,collectionRows } from "../../components/adventure/collection";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdventureTrack } from "../../components/adventure/track";
import { adventureRead, detailHref } from "../../lib/adventure-hub";
import { discover } from "../../lib/home";
import { editorialHref } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";

function slug(value:string|string[]|undefined) {
  return typeof value==="string" && value.length<=100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : undefined;
}

export default async function AdventureMapEntry({searchParams}:{searchParams:SearchParams}) {
  const query=await searchParams;
  const articleSlug=slug(query.articol);
  if(articleSlug){
    const {article}=await loadArticle(articleSlug);
    const map=article?.document.blocks.find(b=>b.type==="collection-map");
    if(article && map?.type==="collection-map"){
      const rows=collectionRows(article);
      return <main id="continut" className="shell" style={{paddingBlock:"3vw"}}>
        <Link className="arrow-link" href={articlePath(article.slug)}>Înapoi la articol</Link>
        <h1 className="site-page-title">{article.title}</h1>
        <section className="collection-view">
          <CollectionMap rows={rows} tracks={map.content.tracks} relief={map.content.relief?"/assets/editorial/relief-ro.webp":undefined} details/>
          <ol>{rows.map(row=><li key={row.id}><Link href={row.href}>{row.title}</Link></li>)}</ol>
        </section>
      </main>;
    }
  }
  const destination=slug(query.destinatie);
  const route=slug(query.traseu);
  const key=destination??route;
  const {universe}=editorialQuery(query);
  if (!key) redirect(editorialHref(discover("adventure-map"),{universe}));
  const context=await adventureRead(client=>client.detail(destination?"destination":"route",key));
  const item=context.data;
  const position=item?.details.position;
  const coordinates=position && typeof position==="object" && "latitude" in position && "longitude" in position &&
    typeof position.latitude==="number" && typeof position.longitude==="number" ? position : undefined;
  return <main className="shell" id="continut" style={{paddingBlock:"clamp(24px,5vw,70px)"}}>
    <Link className="arrow-link" href="/adventure-map">Adventure Map</Link>
    <h1 className="site-page-title">{item?.title??"Reper indisponibil"}</h1>
    <section className="site-panel" style={{padding:"var(--panel-padding)",marginBlock:"18px"}}>
      {item?.geometry ? <AdventureTrack segments={item.geometry.coordinates} label={"Geometrie aprobată: "+item.title} colour="#ec2733"/>
        : coordinates ? <><h2 className="site-section-title">Reper geografic</h2>
          <p>{Number(coordinates.latitude).toFixed(4)}° N, {Number(coordinates.longitude).toFixed(4)}° E</p>
          <p>Poziție informativă din fișa destinației. Pentru deplasare verifică accesul și sursele locale.</p></>
          : <p>Geometria navigabilă și coordonatele publice nu sunt disponibile pentru acest reper.</p>}
    </section>
    {item && <Link className="site-action site-action-primary" href={detailHref(item.kind,item.slug)}>Vezi fișa din Adventure Hub</Link>}
  </main>;
}
