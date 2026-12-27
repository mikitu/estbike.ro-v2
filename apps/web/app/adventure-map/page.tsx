import Link from "next/link";
import { redirect } from "next/navigation";
import { adventureRead, adventureUniverseNames, detailHref, localAdventurePreview, publicRoutePoints } from "../../lib/adventure-hub";
import { universes } from "../../lib/adventure";
import { discover } from "../../lib/home";
import { articlePath, editorialHref } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { loadArticle } from "../../lib/editorial/api";
import { CollectionMap, collectionRows, type MapMarker } from "../../components/adventure/collection";
import { AdventureTrack } from "../../components/adventure/track";
import { Hero } from "../../components/adventure/hub";

const types = { destination:"Destinații", route:"Trasee", experience:"Experiențe", event:"Evenimente" } as const;
const relief = "/assets/editorial/relief-ro.webp";
const disciplineLabels: Record<string, string> = { mtb: "MTB", road: "Road", gravel: "Gravel", touring: "Touring" };
function mapHref(universe:string|undefined, kind:string, discipline?:string, electric?:"true") {
  const query=new URLSearchParams({tip:kind});
  if (universe) query.set("univers",universe);
  if (discipline) query.set("discipline",discipline);
  if (electric) query.set("electric",electric);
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
  const routePoints=item?.kind==="route"?publicRoutePoints(item.details):[];
  const selected=typeof query.reper==="string"&&/^[1-9]\d{0,2}$/.test(query.reper)?routePoints[Number(query.reper)-1]:undefined;
  const coordinates=selected?.position??item?.position;
  const markers: MapMarker[] = item&&coordinates?[{id:item.id,title:selected?.position?selected.name:item.title,number:1,
    href:detailHref(item.kind,item.slug),point:[coordinates.longitude,coordinates.latitude]}]:[];
  const points = (item?.linkedDestinations??[]).flatMap(destination => destination.points.map(point => ({...point,destination})));
  points.forEach((poi,index) => {
    if (poi.position) markers.push({id:poi.destination.id+"-"+index,title:poi.name,number:markers.length+1,
      href:detailHref("destination",poi.destination.slug),point:[poi.position.longitude,poi.position.latitude]});
  });
  const isVelo=item?.universes.includes("velo");
  return <main className="shell" id="continut" style={{paddingBlock:"clamp(24px,5vw,70px)"}}>
    <Link className="arrow-link" href={isVelo?mapHref("velo",item?.kind??"route"):"/adventure-map"}>Adventure Map</Link>
    <h1 className="site-page-title">{selected?.position?selected.name:item?.title??"Reper indisponibil"}</h1>
    <section className="site-panel" style={{padding:"var(--panel-padding)",marginBlock:"18px"}}>
      {item?.geometry && !item.isDemo && !item.editorialConcept && !selected?.position ? <AdventureTrack segments={item.geometry.coordinates} label={"Geometria traseului: "+item.title} colour="#ec2733"/>
        : markers.length ? <><h2 className="site-section-title">Repere geografice</h2>
          <div style={{maxWidth:"650px"}}><CollectionMap rows={markers} relief={relief} details variant="adventure" label="Poziția destinației și punctele de interes"/></div>
          {coordinates&&<p>{coordinates.latitude.toFixed(4)}° N, {coordinates.longitude.toFixed(4)}° E</p>}
          {item?.editorialConcept&&<p>{selected?.position?"Marcajul arată reperul geografic selectat.":"Marcajul arată destinația asociată traseului."}</p>}
          {points.length>0&&<ul>{points.map((poi,index)=><li key={index}><Link href={detailHref("destination",poi.destination.slug)}>{poi.name}</Link></li>)}</ul>}</>
          : <p>Geometria navigabilă și coordonatele publice nu sunt disponibile pentru acest reper.</p>}
    </section>
    {item && <Link className="site-action site-action-primary" href={detailHref(item.kind,item.slug)}>Vezi fișa din Adventure Hub</Link>}
  </main>;
}

async function MapOverview({ params }: { params: Awaited<SearchParams> }) {
  const {universe}=editorialQuery(params);
  const isVelo=universe==="velo";
  if (!isVelo&&!localAdventurePreview()) redirect(editorialHref(discover("adventure-map"), { universe }));
  const kind=Object.keys(types).find(type=>type===params.tip) as keyof typeof types|undefined ?? "destination";
  const discipline=typeof params.discipline==="string"?params.discipline.trim().slice(0,200)||undefined:undefined;
  const electric=params.electric==="true"?"true":undefined;
  const discoveryKind=isVelo&&(kind==="route"||kind==="experience")?kind:undefined;
  const scoped=discoveryKind?await adventureRead(client=>client.discovery({universe:"velo",kind:discoveryKind,discipline,electric,limit:100})):undefined;
  const result=kind==="event"
    ? await adventureRead(client=>client.sessions({events:"true",universe,limit:100}))
    : scoped??await adventureRead(client=>client.browse({kind,universe,limit:100,sort:"title"}));
  const geometries=new Map(scoped?.data?.items.map(item=>[item.id,item.geometry]));
  const records=(result.data?.items??[]).flatMap(item=>{
    const geometry=geometries.get(item.id);
    const first=geometry?.coordinates[0]?.[0];
    const position=item.position??(first?{longitude:first[0],latitude:first[1]}:null);
    return position?[{
      title:item.title,id:"reper-"+item.id,point:[position.longitude,position.latitude],...position,
      href:detailHref(kind==="event"?"experience":kind,item.slug),route:geometry?{geometry}:undefined,
    }]:[];
  }).map((record,index)=>({...record,number:index+1}));
  return <main className="ah" id="continut">
    <Hero compact title="Adventure Map" eyebrow={isVelo?"Universul biciclete":"Hartă editorială demonstrativă"}
      summary="Explorează reperele geografice și deschide fișele Adventure Hub. Pentru ideile de tură, punctul indică destinația asociată."/>
    <div className="ah-shell ah-stack adventure-map-shell">
      <nav className="ah-actions" aria-label="Tipuri de repere">
        {Object.entries(types).map(([key,label])=><Link className={"ah-button"+(key===kind?" ah-primary":"")} key={key}
          href={mapHref(universe,key)} aria-current={key===kind?"page":undefined}>{label}</Link>)}
      </nav>
      <nav className="ah-actions" aria-label="Filtru univers">
        {[undefined,...universes.map(item=>item.slug)].map(item=><Link key={item??"toate"} className="ah-button" aria-current={item===universe?"page":undefined}
          href={mapHref(item,kind)}>{item?adventureUniverseNames[item]:"Toate universurile"}</Link>)}
      </nav>
      {!!scoped?.data?.facets.disciplines.length&&<nav className="ah-actions" aria-label="Discipline de ciclism">
        {[undefined,...scoped.data.facets.disciplines].map(value=><Link key={value??"toate"}
          className={"ah-button"+(value===discipline?" ah-primary":"")} aria-current={value===discipline?"page":undefined}
          href={mapHref(universe,kind,value,electric)}>{value?disciplineLabels[value.toLowerCase()]??value:"Toate disciplinele"}</Link>)}
        {scoped.data.facets.electric&&<Link className={"ah-button"+(electric?" ah-primary":"")} aria-current={electric?"page":undefined}
          href={mapHref(universe,kind,discipline,electric?undefined:"true")}>Potrivit pentru e-bike</Link>}
      </nav>}
      <p role="status">{result.data?`${records.length} repere · ${types[kind]}`:"Reperele sunt temporar indisponibile."}</p>
      {records.length>0&&<>
        <div className="ah-panel ah-map adventure-map-geography"><CollectionMap rows={records} relief={relief} tracks variant="adventure" label="Repere și trasee pe harta României"/></div>
        <ol aria-label="Repere și coordonate" className="adventure-map-index">
          {records.map(point=><li id={point.id} key={point.id} value={point.number}><Link href={point.href}>{point.title}</Link>
            <small>{point.latitude.toFixed(4)}° N · {point.longitude.toFixed(4)}° E</small></li>)}
        </ol>
      </>}
    </div>
  </main>;
}
