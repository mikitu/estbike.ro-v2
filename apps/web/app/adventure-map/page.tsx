import Link from "next/link";
import { redirect } from "next/navigation";
import { adventureRead, adventureUniverseNames, detailHref, localAdventurePreview } from "../../lib/adventure-hub";
import { universes } from "../../lib/adventure";
import { discover } from "../../lib/home";
import { articlePath, editorialHref } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { loadArticle } from "../../lib/editorial/api";
import { CollectionMap, collectionRows } from "../../components/adventure/collection";
import { AdventureTrack } from "../../components/adventure/track";
import { Hero } from "../../components/adventure/hub";

const types = { destination:"Destinații", route:"Trasee", experience:"Experiențe", event:"Evenimente" } as const;
const romaniaBounds = { west:20, east:30, south:43.5, north:48.5 };
function mapHref(universe:string|undefined, kind:string) {
  const query=new URLSearchParams({tip:kind});
  if (universe) query.set("univers",universe);
  return "/adventure-map?"+query;
}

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
  if (!key) return <MapOverview params={query}/>;
  const context=await adventureRead(client=>client.detail(destination?"destination":"route",key));
  const item=context.data;
  const position=item?.position ?? item?.details.position;
  const coordinates=position && typeof position==="object" && "latitude" in position && "longitude" in position &&
    typeof position.latitude==="number" && typeof position.longitude==="number" ? position : undefined;
  return <main className="shell" id="continut" style={{paddingBlock:"clamp(24px,5vw,70px)"}}>
    <Link className="arrow-link" href="/adventure-map">Adventure Map</Link>
    <h1 className="site-page-title">{item?.title??"Reper indisponibil"}</h1>
    <section className="site-panel" style={{padding:"var(--panel-padding)",marginBlock:"18px"}}>
      {item?.geometry && !item.isDemo ? <AdventureTrack segments={item.geometry.coordinates} label={"Geometrie aprobată: "+item.title} colour="#ec2733"/>
        : coordinates ? <><h2 className="site-section-title">Reper geografic</h2>
          <p>{Number(coordinates.latitude).toFixed(4)}° N, {Number(coordinates.longitude).toFixed(4)}° E</p>
          <p>Poziție informativă din fișa destinației. Pentru deplasare verifică accesul și sursele locale.</p></>
          : <p>Geometria navigabilă și coordonatele publice nu sunt disponibile pentru acest reper.</p>}
    </section>
    {item && <Link className="site-action site-action-primary" href={detailHref(item.kind,item.slug)}>Vezi fișa din Adventure Hub</Link>}
  </main>;
}

async function MapOverview({ params }: { params: Awaited<SearchParams> }) {
  const {universe}=editorialQuery(params);
  if (!localAdventurePreview()) redirect(editorialHref(discover("adventure-map"), { universe }));
  const kind=Object.keys(types).find(type=>type===params.tip) as keyof typeof types|undefined ?? "destination";
  const result=kind==="event"
    ? await adventureRead(client=>client.sessions({events:"true",universe,limit:100}))
    : await adventureRead(client=>client.browse({kind,universe,limit:100,sort:"title"}));
  const records=(result.data?.items??[]).flatMap(item=>item.position?[{
    title:item.title, id:item.id, ...item.position,
    href:detailHref(kind==="event"?"experience":kind,item.slug),
  }]:[]);
  return <main className="ah" id="continut">
    <Hero compact title="Adventure Map" eyebrow="Hartă editorială demonstrativă"
      summary="Explorează repere geografice și deschide fișele Adventure Hub. Punctele pentru trasee, experiențe și evenimente indică destinația asociată."/>
    <div className="ah-shell ah-stack adventure-map-shell">
      <nav className="ah-actions" aria-label="Tipuri de repere">
        {Object.entries(types).map(([key,label])=><Link className={"ah-button"+(key===kind?" ah-primary":"")} key={key}
          href={mapHref(universe,key)} aria-current={key===kind?"page":undefined}>{label}</Link>)}
      </nav>
      <nav className="ah-actions" aria-label="Filtru univers">
        {[undefined,...universes.map(item=>item.slug)].map(item=><Link key={item??"toate"} className="ah-button" aria-current={item===universe?"page":undefined}
          href={mapHref(item,kind)}>{item?adventureUniverseNames[item]:"Toate universurile"}</Link>)}
      </nav>
      <p role="status">{result.data?`${records.length} repere · ${types[kind]}`:"Reperele sunt temporar indisponibile."}</p>
      {records.length>0&&<>
        <div className="adventure-map-grid" aria-label="Amplasarea reperelor în grila de coordonate a României">
          <span className="adventure-map-north">N ↑</span>
          {records.map((point,index)=><a key={point.id} className="adventure-map-dot" href={`#reper-${point.id}`} aria-label={point.title}
            title={point.title} style={{left:`${(point.longitude-romaniaBounds.west)/(romaniaBounds.east-romaniaBounds.west)*100}%`,
              top:`${(romaniaBounds.north-point.latitude)/(romaniaBounds.north-romaniaBounds.south)*100}%`}}>{index+1}</a>)}
        </div>
        <ol aria-label="Repere și coordonate" className="adventure-map-index">
          {records.map(point=><li id={`reper-${point.id}`} key={point.id}><Link href={point.href}>{point.title}</Link>
            <small>{point.latitude.toFixed(4)}° N · {point.longitude.toFixed(4)}° E</small></li>)}
        </ol>
      </>}
    </div>
  </main>;
}
