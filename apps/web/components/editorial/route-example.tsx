"use client";

import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Flag, Map, Maximize2, Mountain, Route, X } from "lucide-react";
import type { Article } from "../../../../packages/api-client/editorial";

type Series = NonNullable<Article["example"]>;
const km = (m:number)=>(m/1000).toLocaleString("ro-RO",{maximumFractionDigits:1})+" km";

export function RouteExample({data,background,profile,stages,id,note}:{
  data:Series;background:string;profile?:string;stages?:string;id:string;note?:string;
}) {
  const {points,stops}=data;
  const dialog=useRef<HTMLDialogElement>(null);
  const gradient=useId();
  const [index,select]=useState(0);
  const current=points[index];
  const distance=points[points.length-1].distance;
  const altitudes=points.map(p=>p.elevation);
  const min=Math.min(...altitudes),max=Math.max(...altitudes);
  const floor=Math.floor(min/250)*250,ceiling=Math.ceil(max/250)*250;
  const x=(metres:number)=>56+metres/distance*405;
  const y=(height:number)=>116-(height-floor)/(ceiling-floor)*104;
  const path=points.map(p=>x(p.distance)+","+y(p.elevation)).join(" ");
  const line=points.map(p=>p.x+","+p.y).join(" ");
  const chartLabel="Profil simulat, între "+min+" și "+max+" metri pe "+km(distance);
  const warning=note??"Circuit fictiv fără valoare de navigație.";
  const surface=<svg viewBox="0 0 1200 540" preserveAspectRatio="none" role="img" aria-label="Hartă de simulare, pe relief fictiv">
    <image href={background} width="1200" height="540"/>
    <polyline points={line} fill="none" stroke="white" strokeWidth="18" strokeLinejoin="round"/>
    <polyline points={line} fill="none" stroke="#ed101a" strokeWidth="11" strokeLinejoin="round"/>
    {stops.slice(0,-1).map(stop=>{
      const p=points[stop.index];
      return <g key={stop.index} transform={"translate("+p.x+","+p.y+")"}>
        <circle r="17" stroke="#fff" strokeWidth="7" fill="#d50916"/>
        <text textAnchor="middle" y={p.y<260?-28:60} fill="#fff" fontWeight="800" fontSize="42" stroke="#101416" strokeWidth="12" paintOrder="stroke">{stop.label}</text>
      </g>;
    })}
    <circle cx={current.x} cy={current.y} r="23" fill="#e61219" stroke="white" strokeWidth="7"/>
  </svg>;
  return <div className="ed-simulation">
    <p><strong>Exemplu ilustrativ</strong> {warning}</p>
    <div className="ed-circuit-row">
      <dl className="ed-module">
        <div><dt><Route/> Tip traseu</dt><dd>Circular</dd></div>
        <div><dt><Map/> Lungime</dt><dd>{km(distance)}</dd></div>
        <div><dt><Mountain/> Altitudine min.</dt><dd>{min} m</dd></div>
        <div><dt><Mountain/> Altitudine max.</dt><dd>{max} m</dd></div>
        <div><dt><ArrowUp/> Urcare cumulată</dt><dd>{points.reduce((m,p,i)=>m+Math.max(0,p.elevation-(points[i-1]?.elevation??p.elevation)),0)} m</dd></div>
        <div><dt><ArrowDown/> Coborâre</dt><dd>{points.reduce((m,p,i)=>m+Math.max(0,(points[i-1]?.elevation??p.elevation)-p.elevation),0)} m</dd></div>
        <div><dt><Flag/> Etape</dt><dd>{stops.length-1}</dd></div>
      </dl>
      <div className="ed-module ed-circuit-map">{surface}
        <button type="button" aria-label="Mărește harta ilustrativă" onClick={()=>dialog.current?.showModal()}><Maximize2 size={18}/></button>
      </div>
    </div>
    <dialog ref={dialog} aria-label="Simulare pe relief fictiv">
      <button type="button" aria-label="Închide harta" onClick={()=>dialog.current?.close()}><X/></button>
      <p>{warning}</p>{surface}
    </dialog>
    <div className="ed-circuit-row">
      <section id={id+"-profil"}><h2 className="ed-heading">{profile??"Profil de altitudine"}</h2>
        <div className="ed-module ed-elevation">
          <svg viewBox="0 0 480 142" role="img" aria-label={chartLabel} onPointerMove={event=>{
            const box=event.currentTarget.getBoundingClientRect();
            const metres=((event.clientX-box.left)/box.width*480-56)/405*distance;
            const i=points.findIndex(p=>p.distance>=metres);
            select(i<0?points.length-1:i);
          }}>
            <defs><linearGradient x2="0" y2="1" id={gradient}><stop stopColor="#ff141a" stopOpacity=".86"/><stop offset="1" stopColor="#b90418" stopOpacity=".17"/></linearGradient></defs>
            {Array.from({length:(ceiling-floor)/250+1},(_,i)=>floor+i*250).map(h=><g key={h}>
              <line x1="56" x2="461" y1={y(h)} y2={y(h)} stroke="#363b40"/><text x="49" y={y(h)+5} textAnchor="end">{h} m</text></g>)}
            {Array.from({length:6},(_,i)=>distance*i/5).map(d=><g key={d}>
              <line x1={x(d)} x2={x(d)} y1="12" y2="116" stroke="#363b40"/>
              <text x={x(d)} y="135" textAnchor="middle">{Math.round(d/1000)} km</text></g>)}
            <polygon points={"56,116 "+path+" 461,116"} fill={"url(#"+gradient+")"}/>
            <polyline points={path} stroke="#ff363c" strokeWidth="2.5" fill="none"/>
            <circle cx={x(current.distance)} cy={y(current.elevation)} r="4" fill="white"/>
          </svg>
          <label><input type="range" min="0" max={points.length-1} value={index} onChange={e=>select(Number(e.target.value))} aria-label="Poziție pe profilul ilustrativ"/>
            <output>{km(current.distance)} · {current.elevation} m</output></label>
        </div>
      </section>
      <section id={id+"-etape"}><h2 className="ed-heading">{stages??"Etape"}</h2>
        <ol className="ed-module">{stops.slice(1).map((stop,i)=><li key={stop.index}>
          <button type="button" onClick={()=>select(stop.index)}>
            <b>{i+1}</b>{stops[i].label} – {stop.label}
            <span>{km(points[stop.index].distance-points[stops[i].index].distance)}</span>
          </button></li>)}</ol>
      </section>
    </div>
  </div>;
}
