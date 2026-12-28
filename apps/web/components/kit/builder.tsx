"use client";

import Link from "next/link";
import { ArrowRight, Bookmark, Check, CircleAlert, Share2, ShoppingCart } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getVehicleUniverse } from "../../lib/garage/helpers";
import { activities, approximateTolerance, kitLevels, kitSeasons, kitTemplates, savedKitsPath, validUniverse, type Level } from "../../lib/kit/config";
import { calculateKit, candidatesFor, kitBasketError, kitSlots, sourceSlot, type KitItem } from "../../lib/kit/recommend";
import { defaultConfig, kitId, readShare, toSharedQuery, trackKit, validateKit, type KitChoice, type KitConfig } from "../../lib/kit/state";
import { saveKit, storeCurrentKit, storeDraftKit, useKitStorage } from "../../lib/kit/storage";
import type { SavedVehicle, VehicleSnapshot } from "../../lib/service/requests";
import { vehicleRepository } from "../../lib/vehicles/data";
import { serviceHref } from "../../lib/service/config";
import { catalogueRepository } from "../../lib/shop/repository";
import { formatMoney } from "../../lib/shop/types";
import { useGarageData } from "../service/garage-store";
import { KitConfiguration } from "./configuration";
import { ConfirmBasket, KitConsultation, KitDialog, ReplaceProduct } from "./dialogs";
import { KitAlternative, KitCard, KitComparison, KitHero, Segment, type Results } from "./presentation";

type Params = { [key: string]: string | undefined };
type Dialog = "save" | "share" | "basket" | "consult" | "replace";
type Tab = "recommended" | "alternatives" | "compare";
const navTabs: readonly [Tab,string][] = [["recommended","Kit recomandat"],["alternatives","Alternative"],["compare","Compară"]];
const punctureSetup = {
  camera: { label:"Cu cameră", equipment:"Adaugă o cameră de rezervă compatibilă cu roata și petice potrivite materialului ei." },
  tubeless: { label:"Tubeless", equipment:"Adaugă fitiluri și unealta lor. Ia și o cameră de rezervă dacă producătorii anvelopei și jantei o permit." },
};
const alternativeImages = {
  moto:{premium:"disciplines/moto-adventure.webp",balanced:"disciplines/moto-touring.webp",budget:"disciplines/moto-off-road.webp"},
  velo:{premium:"disciplines/velo-mtb.webp",balanced:"disciplines/velo-gravel.webp",budget:"disciplines/velo-urban.webp"},
  "atv-ssv":{premium:"disciplines/atv-sport.webp",balanced:"disciplines/ssv-utility.webp",budget:"disciplines/atv-recreational.webp"},
  snow:{premium:"disciplines/snow-snowmobile.webp",balanced:"universes/snow.webp",budget:"disciplines/snow-destinations.webp"},
  marine:{premium:"disciplines/marine-jet-ski.webp",balanced:"disciplines/marine-boats.webp",budget:"disciplines/marine-watersports.webp"},
};

function sourceConfig(params: Params, stored: KitConfig | undefined, vehicles: readonly SavedVehicle[]) {
  const shared = readShare(params.kit);
  if (shared) return shared;
  const product = kitId(params.productId) ? catalogueRepository.getById(params.productId) ?? catalogueRepository.getBySlug(params.productId) : undefined;
  const savedVehicle = vehicles.find(vehicle=>vehicle.id===params.vehicleId);
  const definition = kitId(params.vehicleDefinitionId) ? vehicleRepository.byId(params.vehicleDefinitionId)?.definition : undefined;
  const universe = getVehicleUniverse(savedVehicle) ?? definition?.universe ?? (validUniverse(params.univers) ? params.univers : undefined) ?? product?.universeIds[0];
  const base = universe && stored?.universe !== universe ? defaultConfig(universe) : stored ?? defaultConfig(universe);
  const definitionActivity=definition&&activities[definition.universe].some(([id])=>id===definition.segment)?definition.segment:undefined;
  const config = validateKit({...base,activity:params.activitate??definitionActivity??base.activity,season:params.sezon??base.season}) ?? base;
  if(definition){config.definitionId=definition.id;config.vehicleId=savedVehicle?.id;config.vehicleVariantId=vehicleRepository.byId(definition.id)?.listing.variants.find(item=>item.id===params.vehicleVariantId)?.id;}
  if (params.vehicleId) config.vehicleId = savedVehicle?.id;
  else if (!universe && !stored && !params.kit && !params.salvat && !params.productId) config.vehicleId = vehicles.find(vehicle=>vehicle.id==="demo-ktm-890")?.id;
  if (product && product.universeIds.includes(config.universe)) {
    const id = sourceSlot(config,product);
    config.choices = {...config.choices,[id]:{productId:product.id,variantId:kitId(params.variantId)?params.variantId:undefined}};
    config.owned = config.owned.filter(slot=>slot!==id);
  }
  return config;
}

function withVisibleChoices(config: KitConfig, kit: Results) {
  const choices = {...config.choices};
  for (const item of kit.included) {
    if (item.candidate) choices[item.slot.id] = {
      productId:item.candidate.product.id,variantId:item.variant?.id,automatic:item.manual?undefined:true,
    };
  }
  return {...config,choices};
}

export function KitBuilder({ params }: { params: Params }) {
  const storage=useKitStorage();
  const {vehicles}=useGarageData();
  const saved=storage.saved.find(item=>item.id===params.salvat);
  const base=saved?.config??sourceConfig(params,storage.current,vehicles);
  const [preparation,setPreparation]=useState<{universe:string;slots:{slot:string;intent:string}[]}>();
  useEffect(()=>{
    if(params.sursa!=="pregatire") return;
    const frame=requestAnimationFrame(()=>{
      try {
        const key="estbike:kit:preparation";
        const context=JSON.parse(sessionStorage.getItem(key)??"null");
        sessionStorage.removeItem(key);
        if(context && Array.isArray(context.slots) && Date.now()-context.created<60000) setPreparation(context);
      } catch { /* Storage is optional. */ }
    });
    return ()=>cancelAnimationFrame(frame);
  },[params.sursa]);
  if(!saved && preparation?.universe===base.universe){
    for(const slot of kitTemplates[base.universe]){
      const choice=preparation.slots.find(s=>s?.slot===slot.id);
      if(choice?.intent!=="owned" && choice?.intent!=="explore")continue;
      base.omitted=base.omitted.filter(id=>id!==slot.id);
      base.enabled=Array.from(new Set([...base.enabled,slot.id]));
      base.owned=base.owned.filter(id=>id!==slot.id);
      if(choice.intent==="owned")base.owned.push(slot.id);
    }
  }
  const [active,setActive]=useState<KitConfig>();
  const [draft,setDraft]=useState<KitConfig>();
  const [manual,setManual]=useState<VehicleSnapshot>();
  const [activeManual,setActiveManual]=useState<VehicleSnapshot>();
  const [tab,setTab]=useState<Tab>("recommended");
  const [level,setLevel]=useState<Level>("premium");
  const [dialog,setDialog]=useState<Dialog>();
  const [selectedSlot,setSelectedSlot]=useState("");
  const [notice,setNotice]=useState("");
  const [savingId,setSavingId]=useState<string>();
  const config=active??base;
  const hasContext=Boolean(params.kit||params.productId||params.vehicleId||params.vehicleDefinitionId||params.univers||params.activitate||params.sezon||params.salvat);
  const editing=draft??(!hasContext?storage.draft:undefined)??config;
  const activeVehicle=vehicles.find(item=>item.id===config.vehicleId);
  const publicEntry=config.definitionId?vehicleRepository.byId(config.definitionId):undefined;
  const publicVariant=publicEntry?.listing.variants.find(item=>item.id===config.vehicleVariantId);
  const publicVehicle=publicEntry?{...publicEntry.definition,...(publicVariant?{year:publicVariant.year,version:publicVariant.version}:{})}:undefined;
  const publicDraft=editing.definitionId?vehicleRepository.byId(editing.definitionId)?.definition:undefined;
  const vehicle=activeManual??activeVehicle??publicVehicle;
  const suggestions = params.sursa==="articol" && kitId(params.articol) && params.univers===config.universe
    ? kitTemplates[config.universe].filter(slot=>slot.category===params.categorie) : [];
  const focus = suggestions.length===1 ? suggestions[0] : undefined;
  const punctureKit = params.sursa==="pregatire" && params.scop==="trusa-pana" && config.universe==="velo";
  const tyreSetup = params.montaj==="camera" || params.montaj==="tubeless" ? punctureSetup[params.montaj] : undefined;
  const result=calculateKit(config,vehicle);
  const altConfig=(value:Level):KitConfig=>({...config,level:value,choices:{}});
  const alternatives=kitLevels.filter(([value])=>value!==config.level).map(([level])=>({level,result:calculateKit(altConfig(level),vehicle)}));
  const alternative=alternatives.find(item=>item.level===level)?.result??calculateKit(altConfig(level),vehicle);
  const activity=activities[config.universe].find(([id])=>id===config.activity)?.[1]??config.activity;
  const season=kitSeasons.find(([id])=>id===config.season)?.[1];
  const basketError=kitBasketError(result,config);
  const editPending=JSON.stringify(editing)!==JSON.stringify(config)||manual!==activeManual;
  const slot=kitSlots(config).find(item=>item.id===selectedSlot);
  const switching=result.items.find(item=>item.slot.id===selectedSlot)??(slot?{slot,owned:false,manual:false}:undefined);
  const frozen=()=>withVisibleChoices(config,result);
  const entry=params.sursa;
  const unfinished=useRef(false);
  const sharedInvalid=Boolean(params.kit&&!readShare(params.kit));

  useEffect(()=>{
    const initial=sourceConfig(params,undefined,[]);
    trackKit(params.salvat?"reopened":"opened",initial.universe,params.salvat?"customer_account":entry);
    const onLeave=()=>{if(unfinished.current)trackKit("abandoned",initial.universe,entry);};
    window.addEventListener("pagehide",onLeave);
    return ()=>window.removeEventListener("pagehide",onLeave);
  },[entry,params]);

  function commit(next:KitConfig,nextManual:VehicleSnapshot|null|undefined=activeManual) {
    const selection=nextManual??undefined;
    unfinished.current=false;
    if(hasContext&&!params.salvat)window.history.replaceState(null,"","/build-your-kit");
    setActive(next);setDraft(next);setActiveManual(selection);setManual(selection);
    if(!storeCurrentKit(next))setNotice("Setările sunt disponibile pentru această vizită. Stocarea locală este indisponibilă.");
  }
  function edit(next:KitConfig) {
    setDraft(next);unfinished.current=true;
    if(!hasContext)storeDraftKit(config,next);
    const event=next.universe!==editing.universe?"universe":next.activity!==editing.activity?"activity":next.budget!==editing.budget?"budget":undefined;
    if(event)trackKit(event,next.universe,entry);
  }
  function generate() {
    const choices=Object.fromEntries(Object.entries(editing.choices).filter(([,choice])=>!choice.automatic));
    commit({...editing,choices},manual??null);
    setTab("recommended");
    setNotice("Configurația a fost actualizată.");
    trackKit("generated",editing.universe,entry);
  }
  function toggleOwned(item:KitItem) {
    const owned=item.owned?config.owned.filter(id=>id!==item.slot.id):[...config.owned,item.slot.id];
    commit({...frozen(),owned});
    trackKit("owned",config.universe,entry);
  }
  function remove(item:KitItem) {
    const next=frozen();
    delete next.choices[item.slot.id];
    next.enabled=next.enabled.filter(id=>id!==item.slot.id);
    if(!item.slot.required)next.omitted=[...new Set([...next.omitted,item.slot.id])];
    if(item.slot.required&&item.candidate)next.excluded=[...next.excluded,item.candidate.product.id].slice(-20);
    commit(next);
  }
  function changeProduct(choice:KitChoice) {
    const next=frozen();
    next.excluded=next.excluded.filter(id=>id!==choice.productId);
    commit({...next,omitted:next.omitted.filter(id=>id!==selectedSlot),owned:next.owned.filter(id=>id!==selectedSlot),choices:{...next.choices,[selectedSlot]:choice}});
    setDialog(undefined);
    trackKit("replaced",config.universe,entry);
  }
  function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name=String(new FormData(event.currentTarget).get("name")??"").trim();
    if(!name){setNotice("Introdu un nume pentru kit.");return;}
    const id=savingId??saved?.id??crypto.randomUUID();
    if(saveKit({id,name,config:frozen(),total:result.total,updatedAt:new Date().toISOString()})){
      setSavingId(id);setNotice("Kit-ul a fost salvat.");setDialog(undefined);
      trackKit("saved",config.universe,entry);
    }else setNotice("Kit-ul nu a putut fi salvat.");
  }
  function applyAlternative() {
    if(Object.values(config.choices).some(item=>!item.automatic)&&!window.confirm("Înlocuiești produsele selectate manual cu această alternativă?"))return;
    commit(altConfig(level));setNotice("Alternativa a fost aplicată.");setTab("recommended");
    trackKit("alternative",config.universe,entry);
  }

  const alternativesPanel=<><div className="kit-alternative-heading"><h2 className="site-section-title">Alternative pentru kit-ul tău</h2>
    <Segment model="Nivel de echipare">{kitLevels.map(([id,label])=><button type="button" key={id} aria-pressed={level===id} onClick={()=>setLevel(id)}>{label}</button>)}</Segment></div>
    <KitAlternative activity={activity} reference={result} result={alternative} level={level} image={alternativeImages[config.universe][level]} onApply={applyAlternative} /></>;

  const summary=<section className="kit-summary site-panel" aria-label="Total și acțiuni kit">
    <div className="kit-total" aria-live="polite"><h3>Total kit</h3><strong>{formatMoney(result.total)}</strong><small>{result.included.some(item=>item.candidate?.product.variants.length&&!item.variant)?"Estimare până la alegerea variantelor":"Produse și prețuri demo"}</small></div>
    <ul className="kit-indicators">
      <li>{result.missing.length?<CircleAlert className="kit-warning" aria-hidden="true" />:<Check aria-hidden="true" />}{result.missing.length ? result.missing.length+" sloturi obligatorii necompletate" : "Sloturile obligatorii sunt acoperite"}</li>
      <li><span aria-hidden="true">›</span>{activity} · {season}</li>
      <li>{result.difference>0?<CircleAlert className="kit-warning" aria-hidden="true" />:<Check aria-hidden="true" />}{result.difference>0
        ? (result.aboveLimit&&config.mode==="strict"?"Peste bugetul maxim cu ":"Peste buget cu ")+formatMoney(result.difference)
        : "Rămân "+formatMoney(-result.difference)+" din buget"}</li>
      <li><span aria-hidden="true">›</span>{config.mode==="target"?(result.aboveLimit?"Peste toleranța de ":"Țintă cu toleranță de ")+(approximateTolerance*100)+"%":"Buget maxim strict"}</li>
      {result.items.some(item=>item.issue)&&<li className="kit-warning"><CircleAlert aria-hidden="true" />Verifică sloturile marcate în kit.</li>}
    </ul>
    <div className="kit-summary-actions">
      <button className="site-action site-action-primary" type="button" disabled={Boolean(basketError)} onClick={()=>setDialog("basket")}><ShoppingCart aria-hidden="true" />Adaugă kit-ul în coș<ArrowRight aria-hidden="true" /></button>
      {basketError&&<small className="kit-warning">{basketError}</small>}
      {result.included.filter(item=>item.issue&&item.candidate?.fit).map(item=><Link className="kit-text" key={item.slot.id}
        href={serviceHref("compatibilitate",{garaj:activeVehicle?.id,vehicul:vehicle?.type,produs:item.candidate?.product.slug})}>Verifică potrivirea · {item.slot.label}</Link>)}
      <div><button className="site-action" type="button" disabled={!storage.ready} onClick={()=>setDialog("save")}><Bookmark aria-hidden="true" />Salvează kit-ul</button>
      <button className="site-action" type="button" onClick={()=>setDialog("share")}><Share2 aria-hidden="true" />Distribuie</button></div>
    </div>
  </section>;

  return <main id="continut" className="kit-page"><KitHero />
    <div className="shell kit-columns">
        <KitConfiguration key={editing.universe} value={editing} vehicles={vehicles} manualVehicle={manual} publicVehicle={publicDraft}
          onChange={edit} onManual={setManual} onGenerate={generate} onReset={()=>{
            if(!window.confirm("Resetezi configurația curentă?"))return;
            const reset=defaultConfig();setSavingId(undefined);commit(reset,null);setTab("recommended");setNotice("Configurația a fost resetată.");
          }} />
        <section className="kit-results" aria-labelledby="kit-result-title">
          <header className="kit-results-heading"><h2 className="site-section-title" id="kit-result-title">Kitul tău</h2>
            <div className="kit-segment" role="tablist" aria-label="Afișare kit" onKeyDown={event=>{
              const index=navTabs.findIndex(([id])=>id===tab);
              const last=navTabs.length-1;
              const next=event.key==="ArrowRight"?(index+1)%navTabs.length:event.key==="ArrowLeft"?(index+last)%navTabs.length:event.key==="Home"?0:event.key==="End"?last:undefined;
              if(next===undefined)return;
              event.preventDefault();
              event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
              event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.click();
            }}>{navTabs.map(([id,label])=><button key={id} id={"kit-tab-"+id} aria-controls={"kit-panel-"+id} type="button"
              role="tab" aria-selected={tab===id} tabIndex={tab===id?0:-1} onClick={()=>{setTab(id);if(id==="compare")trackKit("compared",config.universe,entry);}}>{label}</button>)}</div></header>
          {(notice||editPending||sharedInvalid||(storage.ready&&params.salvat&&!saved))&&<p className="kit-notice" role="status">{editPending ? "Ai preferințe noi. Generează kit-ul pentru a le aplica." : notice || (sharedInvalid?"Linkul distribuit nu conține o configurație validă.":"Kit-ul salvat nu a fost găsit.")}</p>}
          {saved&&<p className="kit-notice">{saved.name} · {saved.total!==result.total?"Total anterior "+formatMoney(saved.total)+". Prețurile au fost recalculate.":"Prețurile, stocurile și variantele au fost reverificate în catalogul demo."}</p>}
          {navTabs.map(([id])=><div key={id} id={"kit-panel-"+id} role="tabpanel" aria-labelledby={"kit-tab-"+id} hidden={tab!==id} className="kit-tabpanel">
          {tab===id&&id==="recommended"&&<>
            {punctureKit && <div className="kit-notice">
              <strong>Trusă de pană pentru bicicletă{tyreSetup && " · "+tyreSetup.label}</strong>
              <p>Alege pompa după valvă și levierele după jantă. {tyreSetup?.equipment??"Adaugă camera potrivită roții sau kitul de fitiluri pentru montajul tubeless."}</p>
              <Link className="arrow-link" href="/echipamente/accesorii?univers=velo">Accesorii</Link>{" · "}
              <Link className="arrow-link" href="/echipamente/piese-consumabile?univers=velo">Piese și consumabile</Link>
            </div>}
            {focus && <div className="kit-notice">
              <strong>{focus.label}</strong> {focus.fit && "Verifică prinderile și piesele necesare pentru vehiculul ales. "}
              {candidatesFor(focus,config,vehicle).some(c=>c.available)
                ? <button type="button" className="arrow-link" onClick={()=>{setSelectedSlot(focus.id);setDialog("replace");}}>Vezi opțiunile</button>
                : <button type="button" className="arrow-link" onClick={()=>setDialog("consult")}>Cere ajutorul unui specialist</button>}
            </div>}
            <ul className="kit-card-grid">{result.items.map(item=><li key={item.slot.id}><KitCard item={item} onChange={()=>{setSelectedSlot(item.slot.id);setDialog("replace");}} onOwned={()=>toggleOwned(item)} onRemove={!item.owned&&item.candidate&&(!item.slot.required||item.manual)?()=>remove(item):undefined} /></li>)}</ul>
            <details className="kit-expander kit-optional-controls"><summary>Echipament opțional</summary>
              <div className="kit-optional">{kitTemplates[config.universe].filter(slot=>!slot.required).map(slot=><button className="site-action" key={slot.id} type="button" onClick={()=>{setSelectedSlot(slot.id);setDialog("replace");}}>{slot.label}</button>)}</div>
            </details>
          </>}
          {tab===id&&id==="alternatives"&&alternativesPanel}
          {tab===id&&id==="compare"&&<KitComparison current={result} alternatives={alternatives} />}
          </div>)}
          {summary}
          <div className="kit-under-products">
            <Link className="arrow-link" href={savedKitsPath}>Kit-urile mele</Link>
            <button type="button" className="arrow-link" onClick={()=>setDialog("consult")}>Cere ajutorul unui specialist</button>
          </div>
        </section>
    </div>
    {dialog==="replace"&&switching&&<ReplaceProduct key={switching.slot.id} item={switching} options={candidatesFor(switching.slot,config,vehicle)}
      total={result.total} vehicle={activeVehicle} save={changeProduct} close={()=>setDialog(undefined)} />}
    {dialog==="basket"&&<ConfirmBasket config={frozen()} vehicle={vehicle} update={next=>{commit(next);trackKit("added",config.universe,entry);}} close={()=>setDialog(undefined)} />}
    {dialog==="consult"&&<KitConsultation config={config} vehicle={vehicle} items={result.items} close={()=>setDialog(undefined)} onSubmit={()=>trackKit("consultation",config.universe,entry)} />}
    {dialog==="save"&&<KitDialog title="Salvează kit-ul" close={()=>setDialog(undefined)}><form className="kit-dialog-form" onSubmit={save}>
      <label>Nume kit<input name="name" maxLength={70} defaultValue={storage.saved.find(item=>item.id===savingId)?.name??saved?.name??"Kit "+activity} required /></label>
      <p>{storage.synced ? "Kit-ul se salvează în contul EST BIKE." : "Kit-ul se salvează în acest browser."}</p><button className="site-action site-action-primary" type="submit">Salvează</button>
    </form></KitDialog>}
    {dialog==="share"&&<ShareDialog config={frozen()} close={()=>setDialog(undefined)} />}
  </main>;
}

function ShareDialog({ config, close }: { config:KitConfig;close:()=>void }) {
  const [message,setMessage]=useState("");
  const url=new URL("/build-your-kit",window.location.origin);
  url.search=toSharedQuery(config).toString();
  const href=url.toString();
  return <KitDialog title="Distribuie configurația" close={close}>
    <p>Linkul include preferințele, produsele și variantele. Destinatarul poate adapta configurația.</p>
    <label>Link de distribuire<input readOnly value={href} onFocus={event=>event.target.select()} /></label>
    <div className="kit-dialog-actions">
      <button type="button" className="site-action site-action-primary" onClick={async()=>{
        try{await navigator.clipboard.writeText(href);setMessage("Link copiat.");trackKit("shared",config.universe);}
        catch{setMessage("Selectează linkul și copiază-l manual.");}
      }}>Copiază linkul</button>
      {typeof navigator.share==="function"&&<button type="button" className="site-action" onClick={async()=>{
        try{await navigator.share({title:"Build Your Kit",url:href});trackKit("shared",config.universe);}
        catch{setMessage("Poți distribui linkul prin copiere.");}
      }}>Distribuie din dispozitiv</button>}
    </div>
    {message&&<p role="status">{message}</p>}
  </KitDialog>;
}
