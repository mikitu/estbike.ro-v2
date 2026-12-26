import { Armchair, BatteryCharging, Bike, CircleGauge, Fuel, Gauge, Settings, Weight, Zap } from "lucide-react";
import { techFields } from "../../lib/vehicles/query";
import type { VehicleDefinition } from "../../lib/vehicles/types";

const detailFields = {
  cuplu:["Cuplu","Nm"], trepte:["Transmisie","trepte"], rezervor:["Rezervor","l"], greutate:["Greutate","kg"],
  inaltimeSa:["Înălțime șa","mm"], roataFata:["Roată față","″"],
} as const;
const fields = { ...techFields, ...detailFields };
const keyIcons = { cilindree: Gauge, putere: Zap, trepte: Settings, transmisie: Settings, rezervor: Fuel, greutate: Weight, inaltimeSa: Armchair, baterie: BatteryCharging, roti: Bike };
const keyFields = {
  moto:["cilindree","putere","trepte","rezervor","greutate","inaltimeSa","transmisie"],
  velo:["cadru","roti","suspensie","asistenta","baterie","marimeCadru"],
  "atv-ssv":["cilindree","putere","tractiune","locuri"],
  snow:["cilindree","putere","tipMotor"],
  marine:["putere","locuri","tipMotor"],
};
const groups = [
  ["Motor și putere",["tipMotor","cilindree","putere","cuplu"]],
  ["Transmisie și tracțiune",["transmisie","trepte","tractiune"]],
  ["Cadru, suspensii și roți",["cadru","suspensie","roti","roataFata"]],
  ["Dimensiuni și capacități",["greutate","inaltimeSa","rezervor","locuri","marimeCadru"]],
  ["Asistență electrică",["asistenta","baterie"]],
] as const;
const label = (key:string)=>fields[key as keyof typeof fields]?.[0]??key;
const valueText = (key:string,value:string|number)=>{
  const unit=fields[key as keyof typeof fields]?.[1];
  return value+(unit?" "+unit:"");
};
export function KeySpecs({ universe, specs }: { universe:VehicleDefinition["universe"]; specs:VehicleDefinition["specs"] }){
  const keys=keyFields[universe].filter(key=>specs[key]!==undefined).slice(0,6);
  if(!keys.length)return null;
  return <dl className="vd-key-specs" aria-label="Specificații principale">{keys.map(key=>{
    const Icon=keyIcons[key as keyof typeof keyIcons]??CircleGauge;
    return <div key={key}><Icon aria-hidden="true" /><div><dt>{label(key)}</dt><dd>{valueText(key,specs[key])}</dd></div></div>;
  })}</dl>;
}

export function TechnicalSpecs({specs}:{specs:VehicleDefinition["specs"]}){
  const defined=new Set<string>(groups.flatMap(([,keys])=>keys));
  const sections=[...groups,["Alte date",Object.keys(specs).filter(key=>!defined.has(key))] as const];
  return <div className="vd-spec-groups">{sections.flatMap(([name,keys])=>{
    const present=keys.filter(key=>specs[key]!==undefined);
    return present.length?[<section key={name} className="vehicle-panel"><h3><Gauge aria-hidden="true" />{name}</h3>
      <dl>{present.map(key=><div key={key}><dt>{label(key)}</dt><dd>{valueText(key,specs[key])}</dd></div>)}</dl></section>]:[];
  })}</div>;
}
