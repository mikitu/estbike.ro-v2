"use client";

import { ChevronLeft, ChevronRight, List, Share2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function Contents({sections,mobile=false}:{sections:{id:string;heading:string}[];mobile?:boolean}) {
  const [current,setCurrent] = useState(sections[0]?.id);
  useEffect(()=>{
    function update() {
      const readingLine=Math.min(180,window.innerHeight*.24);
      let active=sections[0]?.id;
      let closest=-Infinity;
      for (const {id} of sections) {
        const target=document.getElementById(id);
        if (!target?.getClientRects().length) continue;
        const top=target.getBoundingClientRect().top;
        // In paired rows, keep the first heading if two targets share the same start.
        if (top<=readingLine && top>closest) {active=id;closest=top;}
      }
      setCurrent(active);
    }
    update();
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    window.addEventListener("hashchange",update);
    return ()=>{
      window.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
      window.removeEventListener("hashchange",update);
    };
  },[sections]);
  const links = <nav aria-label="Cuprins articol">{sections.map(({id,heading})=>
    <a key={id} href={"#"+id} aria-current={id===current?"location":undefined} onClick={()=>{
      const section=document.getElementById(id);
      if(section instanceof HTMLDetailsElement)section.open=true;
    }}><ChevronRight size={15}/>{heading}</a>
  )}</nav>;
  return mobile ? <details className="ed-toc ed-toc-mobile"><summary><List size={18}/>Cuprins</summary>{links}</details>
    : <div className="ed-toc"><h2>Cuprins</h2>{links}</div>;
}

export function ShareArticle({title,path}:{title:string;path:string}) {
  const [message,setMessage] = useState("");
  const [fallback,setFallback] = useState("");
  async function share() {
    const url = new URL(path,location.origin).href;
    try {
      if (navigator.share) {
        await navigator.share({title,url});
        return;
      }
      await navigator.clipboard.writeText(url);
      setMessage("Link copiat.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFallback(url);
      setMessage("Selectează și copiază linkul.");
    }
  }
  return <div className="ed-share">
    <button type="button" aria-label="Distribuie articolul" onClick={share}><Share2 size={17}/></button>
    <span role="status">{message}</span>
    {fallback && <input aria-label="Linkul articolului" readOnly value={fallback} onFocus={event=>event.currentTarget.select()}/>}
  </div>;
}

export function GalleryStrip({label,children,products=false}:{label:string;children:ReactNode;products?:boolean}) {
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [navigation,setNavigation] = useState({previous:false,next:false});
  useEffect(()=>{
    const region = track.current;
    if (!region) return;
    function measure() {
      if (!region) return;
      setNavigation({previous:region.scrollLeft>2,next:region.scrollWidth-region.clientWidth-region.scrollLeft>2});
    }
    const size = new ResizeObserver(measure);
    size.observe(region);
    region.addEventListener("scroll",measure,{passive:true});
    measure();
    return ()=>{size.disconnect();region.removeEventListener("scroll",measure);};
  },[]);
  function move(direction:number) {
    const region = track.current;
    if (!region) return;
    region.scrollBy({left:region.clientWidth*direction*.75,
      behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  const controls = navigation.previous || navigation.next;
  return <div className="ed-gallery-strip">
    {controls && <button type="button" aria-label={products?"Produse anterioare":"Imagini anterioare"} aria-controls={id}
      disabled={!navigation.previous} onClick={()=>move(-1)}><ChevronLeft size={19}/></button>}
    <div ref={track} id={id} className="ed-gallery-track" role="region" aria-label={label} tabIndex={controls?0:undefined}>{children}</div>
    {controls && <button type="button" aria-label={products?"Produse următoare":"Imagini următoare"} aria-controls={id}
      disabled={!navigation.next} onClick={()=>move(1)}><ChevronRight size={19}/></button>}
  </div>;
}

export function PhotoGallery({photos, variant}:{photos:{src:string;alt:string;caption:string}[];variant?:"route"|"experience"|"feature"}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [index,setIndex]=useState(0);
  const active=photos[index];
  if (!active) return null;
  function open(i:number) {
    setIndex(i);
    dialog.current?.showModal();
  }
  function step(n:number) {setIndex(i=>(i+n+photos.length)%photos.length);}
  return <div className={variant==="route"?"ed-photo-gallery rf-photo-gallery":"ed-photo-gallery"}>
    <div>{photos.slice(0,variant==="feature"?1:4).map((photo,i)=><button key={i} type="button" onClick={()=>open(i)} aria-label={"Mărește fotografia "+(i+1)+" · "+photo.alt}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Shared with the staff preview. */}
      <img src={photo.src} alt={photo.alt} loading="lazy"/>
    </button>)}</div>
    {variant==="route"?<button className="rf-gallery-next" type="button" aria-label="Vezi galeria completă" onClick={()=>open(0)}><ChevronRight aria-hidden="true"/></button>:
      variant==="feature"?null:<button type="button" onClick={()=>open(0)}>{variant==="experience"?"Vezi toată galeria ("+photos.length+") →":"Vezi galeria completă ↗"}</button>}
    <dialog aria-label="Galerie foto" ref={dialog} onKeyDown={e=>{
      if (e.key==="ArrowLeft") step(-1);
      if (e.key==="ArrowRight") step(1);
    }}>
      <button type="button" onClick={()=>dialog.current?.close()}>Închide ×</button>
      {/* eslint-disable-next-line @next/next/no-img-element -- Full resolution, no remote image transformation. */}
      <img src={active.src} alt={active.alt}/>
      <footer>
        {photos.length>1 && <button type="button" onClick={()=>step(-1)} aria-label="Fotografia anterioară"><ChevronLeft/></button>}
        <span aria-live="polite">{index+1} / {photos.length}{active.caption?" · "+active.caption:""}</span>
        {photos.length>1 && <button type="button" onClick={()=>step(1)} aria-label="Fotografia următoare"><ChevronRight/></button>}
      </footer>
    </dialog>
  </div>;
}
