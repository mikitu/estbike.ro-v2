import type {Article, ArticleBlock} from "../../../../packages/api-client/editorial";
import outline from "./romania.json";
import "./collection.css";

type Collection=Extract<ArticleBlock,{type:"route-collection"}>;
type Metric=Collection["content"]["columns"][number];
export const labels:Record<Metric,string>={surface:"Suprafață lac",gain:"Urcare cumulată",maximum:"Altitudine max.",difficulty:"Dificultate",duration:"Durată estimată",destination:"Reper",region:"Zonă",type:"Tip",context:"Recomandat pentru",activity:"Activitate",distance:"Distanță",version:"Versiune",verification:"Verificare"};
export function collectionRows(article:Article){
  const block=article.document.blocks.find((b):b is Collection=>b.type==="route-collection");
  if(!block)return [];
  return block.content.entries.flatMap(entry=>{
    const ref=article.references.find(r=>r.kind===entry.reference?.kind&&r.id===entry.reference?.id);
    if(!ref?.href)return [];
    const route=ref.route;
    const fields:Partial<Record<Metric,string>>={
      maximum:route?.maximumElevationMeters!=null?route.maximumElevationMeters+" m":undefined,
      gain:route?.elevationGainMeters!=null?route.elevationGainMeters+" m":undefined,
      duration:route?.durationMinutes?route.durationMinutes+" min":undefined,difficulty:route?.difficulty,
      destination:ref.title,region:ref.detail,context:entry.context,type:route?"Traseu":ref.geographyType??"Destinație",
      surface:ref.surfaceHectares?"≈ "+(ref.surfaceHectares/100).toLocaleString("ro-RO")+" km²":undefined,
      activity:route ? entry.routeActivity??route.activity : undefined,distance:route?(route.distanceMeters/1000).toLocaleString("ro-RO",{maximumFractionDigits:1})+" km":undefined,
      verification:route?new Date(route.approvedAt).toLocaleDateString("ro-RO",{timeZone:"Europe/Bucharest"}):undefined,
      version:route?String(route.version):undefined
    };
    const point=ref.position?[ref.position.longitude,ref.position.latitude]:route?.geometry.coordinates[0]?.[0];
    return [{entry,fields,point,route,href:ref.href,title:entry.title??ref.title,id:"reper-"+entry.itemId}];
  }).map((row,index)=>({...row,number:index+1}));
}
export type Rows=ReturnType<typeof collectionRows>;

// Natural Earth 1:50m, Admin 0, Romania (public domain). All layers use the same projection.
export function CollectionMap({rows,tracks=false,details=false,relief}:{rows:Rows;relief?:string;tracks?:boolean;details?:boolean}){
  const markers=rows.filter(r=>r.point);
  if(!markers.length)return null;
  const lines=tracks?markers.flatMap(r=>r.route?.geometry.coordinates??[]):[];
  const points=[...outline,...markers.flatMap(r=>r.point?[r.point]:[])];
  let west=Infinity,east=-Infinity,north=-Infinity,south=Infinity;
  function bounds([x,y]:number[]){
    west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);
  }
  points.forEach(bounds);
  lines.forEach(line=>line.forEach(bounds));
  const scale=Math.min(286/(east-west)/.7,172/(north-south));
  const project=([x,y]:number[])=>[150+(x-(west+east)/2)*scale*.7,100-(y-(north+south)/2)*scale];
  const [x0,y0]=project([19,49]);
  // Separate nearby labels without moving the geographical points.
  const placed:number[][]=[];
  const pins=markers.map(marker=>{
    const [x,y]=project(marker.point!);
    const gap=relief?28:24;
    let px=x,py=y;
    for(let ring=1;placed.some(([u,v])=>Math.hypot(px-u,py-v)<gap)&&ring<=10;ring++){
      for(let step=0;step<12;step++){
        const angle=step*Math.PI/6;
        const u=x+Math.cos(angle)*ring*gap, v=y+Math.sin(angle)*ring*gap;
        if(u<14||u>286||v<29||v>188||placed.some(([a,b])=>Math.hypot(u-a,v-b)<gap))continue;
        px=u;py=v;break;
      }
    }
    placed.push([px,py]);
    return {...marker,x,y,px,py};
  });
  const clip=details?"map-country":"article-country";
  return <div className="collection-chart">
    <svg viewBox="0 0 300 190" aria-label="Reperele colecției" role="group">
      <polygon points={outline.map(project).join(" ")} fill="#11181a" stroke="#cbcece" strokeWidth=".85"/>
      {relief&&<><defs><clipPath id={clip}><polygon points={outline.map(project).join(" ")}/></clipPath></defs>
        <image href={relief} x={x0} y={y0} width={12*scale*.7} height={7*scale} preserveAspectRatio="none"
          clipPath={"url(#"+clip+")"} style={{filter:"saturate(2.6) hue-rotate(24deg) contrast(1.55) brightness(.39)"}}/>
        <polygon points={outline.map(project).join(" ")} fill="none" stroke="white" strokeWidth=".9"/>
      </>}
      {lines.map((line,i)=><polyline key={i} points={line.map(project).join(" ")} fill="none" stroke="#fa1620" strokeWidth="2"/>)}
      {pins.map(({id,x,y,px,py})=>px===x && py===y?null:<g key={id} stroke="white">
        <line x1={x} y1={y} x2={px} y2={py-10}/><circle cx={x} cy={y} r="2.5" fill="#e20b16"/>
      </g>)}
      {pins.map(({px,py,number,title,id,href})=>{
        return <a key={id} href={details?href:"#"+id} aria-label={number+". "+title}>
          <title>{title}</title>
          <g transform={`translate(${px},${py}) scale(${relief ? 1.2 : 1})`}><path stroke={relief?"white":"none"} fill="#e20b16" d="M0 0Q-10-8-10-13a10 10 0 1 1 20 0Q10-8 0 0Z"/>
          <text textAnchor="middle" y="-9" fill="white" fontSize="13" fontWeight="800">{number}</text></g>
        </a>;
      })}
    </svg>
  </div>;
}
