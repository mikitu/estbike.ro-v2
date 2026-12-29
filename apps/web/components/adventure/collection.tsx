import type {Article, ArticleBlock} from "../../../../packages/api-client/editorial";
import outline from "./romania.json";
import { findReliefRegion, PlanningMapLines, RouteRegionMap } from "./route-region-map";
import { nationalRelief, type ReliefRegion } from "./map-geography";
import { MapAttribution } from "./map-attribution";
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
export type MapMarker = Pick<Rows[number], "id" | "title" | "href" | "number"> & {
  point?: number[];
  route?: { geometry: { coordinates: number[][][] } } | null;
};

// Natural Earth 1:50m, Admin 0, Romania (public domain). All layers use the same projection.
export function CollectionMap({rows,tracks=false,details=false,relief,label="Reperele colecției",variant="article",planningSegments,planningRelief}:{
  rows:MapMarker[];relief?:string;tracks?:boolean;details?:boolean;label?:string;variant?:"article"|"adventure"|"preview"|"route";planningSegments?:number[][][];planningRelief?:ReliefRegion;
}){
  const markers=rows.filter(r=>r.point);
  const usesCopernicus = relief === nationalRelief.image;
  if(variant==="route"){
    const lines = tracks ? markers.flatMap(marker => marker.route?.geometry.coordinates ?? []) : [];
    const region = findReliefRegion(markers, planningSegments ?? lines, planningRelief);
    if (region) return <RouteRegionMap region={region} markers={markers} lines={lines}
      planningSegments={planningSegments} label={label}/>;
  }
  if(variant==="preview")return <>
    <RegionalPreview markers={markers} relief={relief} tracks={tracks} label={label} routeDetail={false}/>
    {relief && <MapAttribution layers={usesCopernicus ? ["naturalEarth", "copernicus90"] : ["naturalEarth"]} className="collection-preview-attribution"/>}
  </>;
  if(variant==="route")return <RegionalPreview markers={markers} relief={relief??nationalRelief.image} tracks={tracks}
    label={label} planningSegments={planningSegments} routeDetail/>;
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
  const clip=variant==="adventure"?"adventure-map-country":details?"map-country":"article-country";
  return <div className={"collection-chart collection-chart-"+variant}>
    <svg viewBox="0 0 300 190" aria-label={label} role="group">
      <polygon points={outline.map(project).join(" ")} fill="#11181a" stroke="#cbcece" strokeWidth=".85"/>
      {relief&&<><defs><clipPath id={clip}><polygon points={outline.map(project).join(" ")}/></clipPath></defs>
        <image href={relief} x={x0} y={y0} width={12*scale*.7} height={7*scale} preserveAspectRatio="none"
          clipPath={"url(#"+clip+")"}/>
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
    <MapAttribution layers={usesCopernicus ? ["naturalEarth", "copernicus90"] : ["naturalEarth"]} className="collection-attribution"/>
  </div>;
}

function RegionalPreview({markers,relief,tracks,label,routeDetail,planningSegments}:{
  markers:MapMarker[];relief?:string;tracks:boolean;label:string;routeDetail:boolean;planningSegments?:number[][][];planningRelief?:ReliefRegion;
}){
  const marker = markers[0];
  const lines=tracks?(routeDetail?markers.flatMap(entry=>entry.route?.geometry.coordinates??[]):marker?.route?.geometry.coordinates??[]):[];
  const point=marker?.point ?? [25,45.5];
  const visibleMarkers = routeDetail ? markers : markers.slice(0, 1);
  const extentLines=planningSegments ?? lines;
  const coordinates=[point,...extentLines.flat(),...visibleMarkers.flatMap(entry => entry.point ? [entry.point] : [])];
  const [west,east,south,north]=coordinates.reduce(([w,e,s,n],[x,y])=>[Math.min(w,x),Math.max(e,x),Math.min(s,y),Math.max(n,y)],
    [point[0],point[0],point[1],point[1]]);
  const centerX=(east+west)/2,centerY=(north+south)/2;
  const height=routeDetail?320:128;
  const scale=Math.min((routeDetail?360:114)/Math.max(.015,(east-west)*.7),
    (routeDetail?245:39)/Math.max(.011,north-south),extentLines.length||visibleMarkers.length>1?6200:88);
  const project=([x,y]:number[])=>[(routeDetail?240:292)+(x-centerX)*scale*.7,(routeDetail?160:68)-(y-centerY)*scale];
  const [left,top]=project([19,49]);
  return <svg className="ad-discovery-map-figure" viewBox={`0 0 480 ${height}`}
    preserveAspectRatio={routeDetail?"xMidYMid meet":"xMidYMid slice"} role="group" aria-label={label}>
    {relief&&<image href={relief} x={left} y={top} width={12*scale*.7} height={7*scale} preserveAspectRatio="none"
      />}
    {!relief && <rect width="480" height={height} fill="#24352e"/>}
    {lines.map((line,index)=><polyline key={index} points={line.map(project).map(pair=>pair.join(",")).join(" ")}
      fill="none" stroke={routeDetail?"#ff666d":"#fb2833"} strokeWidth={routeDetail?4.5:2.6}
      strokeLinecap="round" strokeLinejoin="round" style={{filter:"drop-shadow(0 0 3px #fa1620)"}}/>)}
    <PlanningMapLines segments={planningSegments} project={project}/>
    {visibleMarkers.map(entry => {
      if (!entry.point) return null;
      const [x, y] = project(entry.point);
      return <a key={entry.id} href={entry.href} aria-label={"Vezi pe hartă "+entry.title}>
        <title>{entry.title}</title>
        <g transform={`translate(${x},${y})`}><path fill="#e00006" stroke="white" strokeWidth="2.8" d="M0 0Q-8-6-8-12a8 8 0 0 1 16 0Q8-6 0 0Z"/></g>
      </a>;
    })}
  </svg>;
}
