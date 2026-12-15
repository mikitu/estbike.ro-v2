import Image from "next/image";
import { ActionLink } from "../../components/actions";
import { money,type Model } from "./model";

export type Demonstration = NonNullable<Model["demonstration"]>;

const site = (process.env.ESTBIKE_SITE_BASE_URL ?? "http://127.0.0.1:3002").replace(/\/$/,"");

export const demoImageUrl = (path:string) => process.env.NODE_ENV === "production"
  ? "/showroom-demo-media?" + new URLSearchParams({ path })
  : site + "/assets/" + path;
export const demoPublicUrl = (demo:Demonstration) => site+demo.publicPath;

export function ShowroomPhoto({src,alt,priority=false}:{src:string;alt:string;priority?:boolean}) {
  return <a className="showroom-photo" href={src} target="_blank" rel="noreferrer" aria-label={alt+" · deschide fotografia"}>
    <Image src={src} alt={alt} width={720} height={440} loading={priority?"eager":"lazy"} unoptimized/>
  </a>;
}

export function DemoPresentation({demo,name}:{demo:Demonstration;name:string}) {
  return <section className="table-card showroom-panel">
    <h2>{demo.overviewTitle}</h2>
    {demo.introduction&&<p>{demo.introduction}</p>}
    {demo.actionImage&&<ShowroomPhoto src={demoImageUrl(demo.actionImage)} alt={name+" · fotografie în mers"}/>}
    {!!demo.highlights.length&&<ul className="showroom-demo-highlights">{demo.highlights.map(item=><li key={item}>{item}</li>)}</ul>}
  </section>;
}

export function DemoEquipment({demo}:{demo:Demonstration}) {
  return <div className="showroom-panels">{demo.features.map(feature=><section className="table-card showroom-panel" key={feature.title}>
    <h2>{feature.title}</h2>{feature.image&&<ShowroomPhoto src={demoImageUrl(feature.image)} alt={feature.title}/>}<p>{feature.description}</p>
  </section>)}</div>;
}

const formattedPrice=(price:{amount:number;currency:string}|undefined)=>price?money(String(price.amount),price.currency):"La cerere";

export function DemoAccessories({demo}:{demo:Demonstration}) {
  return <section className="table-card showroom-panel">
    <h2>Accesorii demonstrative</h2><p>Originea OEM și compatibilitatea necesită confirmare pentru fiecare produs.</p>
    <div className="showroom-demo-accessories">{demo.accessories.map(item=><article key={item.id}>
      {item.image&&<ShowroomPhoto src={demoImageUrl(item.image)} alt={item.name}/>}
      <div><ActionLink href={"/operatiuni/produse/"+item.id}>{item.name}</ActionLink><p>{formattedPrice(item.price)}</p></div>
    </article>)}</div>
  </section>;
}

const technicalFields:Record<string,readonly [string,string?]>={
  tipMotor:["Tip motor"],cilindree:["Cilindree","cm³"],putere:["Putere","CP"],transmisie:["Tip transmisie"],
  trepte:["Trepte","trepte"],roataFata:["Roată față","″"],greutate:["Greutate","kg"],inaltimeSa:["Înălțime șa","mm"],rezervor:["Rezervor","l"],
};
export function specificationText(key:string,value:string|number|boolean,demo:boolean) {
  const [label,unit]=demo?technicalFields[key]??[key]:[key];
  return [label,typeof value==="number"&&unit?value+" "+unit:String(value)] as const;
}
