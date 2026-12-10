import Image from "next/image";
import { ActionLink } from "../../components/actions";
import { DataTable } from "../../components/management";
import { money,routes,type Model } from "./model";

export type Demonstration = NonNullable<Model["demonstration"]>;

const site = (process.env.ESTBIKE_SITE_BASE_URL ?? "http://127.0.0.1:3002").replace(/\/$/,"");

export const demoImageUrl = (path:string) => site+"/assets/"+path;
export const demoPublicUrl = (demo:Demonstration) => site+demo.publicPath;

function Photo({path,alt,priority=false}:{path:string;alt:string;priority?:boolean}) {
  const src=demoImageUrl(path);
  return <a className="showroom-demo-photo" href={src} target="_blank" rel="noreferrer" aria-label={alt+" · deschide fotografia"}>
    <Image src={src} alt={alt} width={720} height={440} loading={priority?"eager":"lazy"} unoptimized/>
  </a>;
}

export function DemoGallery({demo,name}:{demo:Demonstration;name:string}) {
  const [main,...details]=demo.gallery;
  if (!main) return null;
  return <div className="showroom-demo-gallery">
    <Photo path={main} alt={name+" · imagine principală"} priority/>
    {!!details.length&&<div className="showroom-demo-thumbnails">{details.map((path,index)=>
      <Photo key={path} path={path} alt={name+" · imagine "+(index+2)}/>)}</div>}
  </div>;
}

export function DemoOverview({demo,name}:{demo:Demonstration;name:string}) {
  return <div className="showroom-panels">
    <section className="table-card showroom-panel"><h2>Galerie foto</h2><DemoGallery demo={demo} name={name}/></section>
    <section className="table-card showroom-panel"><h2>{demo.overviewTitle}</h2>
      <p>{demo.introduction}</p>
      {demo.actionImage&&<Photo path={demo.actionImage} alt={name+" · fotografie în mers"}/>}
      {!!demo.highlights.length&&<ul className="showroom-demo-highlights">{demo.highlights.map(item=><li key={item}>{item}</li>)}</ul>}
      <div><ActionLink href={demoPublicUrl(demo)}>Vezi fișa publică</ActionLink></div>
    </section>
  </div>;
}

export function DemoEquipment({demo}:{demo:Demonstration}) {
  return <div className="showroom-panels">{demo.features.map(feature=><section className="table-card showroom-panel" key={feature.title}>
    <h2>{feature.title}</h2>{feature.image&&<Photo path={feature.image} alt={feature.title}/>}<p>{feature.description}</p>
  </section>)}</div>;
}

const availability:Record<Demonstration["variants"][number]["availability"],string>={
  "in-stock":"În stoc","on-order":"La comandă",preorder:"Precomandă",confirm:"Disponibilitate de confirmat",unavailable:"Indisponibil",
};
const formattedPrice=(price:{amount:number;currency:string}|undefined)=>price?money(String(price.amount),price.currency):"La cerere";

export function DemoConfigurations({demo,listings}:{demo:Demonstration;listings:boolean}) {
  return <DataTable columns={["Configurație","An model","Disponibilitate demonstrativă","Preț demonstrativ","Acțiuni"]}
    rows={demo.variants.map(row=>({key:row.id,cells:[
      <div className="showroom-identity" key="variant">
        {row.image&&<span className="showroom-image"><Image src={demoImageUrl(row.image)} alt="" width={96} height={64} unoptimized/></span>}
        <div><strong>{row.colour}</strong><small>{row.version}</small></div>
      </div>,row.year,availability[row.availability],formattedPrice(row.price),
      <ActionLink key="details" href={listings&&row.listingId?routes.listings+"/"+row.listingId:routes.configurations+"/"+row.id}>
        {listings&&row.listingId?"Vezi listarea":"Vezi configurația"}
      </ActionLink>,
    ]}))}/>;
}

export function DemoAccessories({demo}:{demo:Demonstration}) {
  return <section className="table-card showroom-panel">
    <h2>Accesorii demonstrative</h2><p>Originea OEM și compatibilitatea necesită confirmare pentru fiecare produs.</p>
    <div className="showroom-demo-accessories">{demo.accessories.map(item=><article key={item.id}>
      {item.image&&<Photo path={item.image} alt={item.name}/>}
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
