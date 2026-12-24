import Link from "next/link";
import { redirect } from "next/navigation";
import { adventureRead, adventureUniverseNames, detailHref, localAdventurePreview } from "../../lib/adventure-hub";
import { universes } from "../../lib/adventure";
import { discover } from "../../lib/home";
import { editorialHref } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { Hero } from "../../components/adventure/hub";

const types = { destination:"Destinații", route:"Trasee", experience:"Experiențe", event:"Evenimente" } as const;
const romaniaBounds = { west:20, east:30, south:43.5, north:48.5 };
function mapHref(universe:string|undefined, kind:string) {
  const query=new URLSearchParams({tip:kind});
  if (universe) query.set("univers",universe);
  return "/adventure-map?"+query;
}

export default async function AdventureMapEntry({ searchParams }: { searchParams: SearchParams }) {
  const params=await searchParams;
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
