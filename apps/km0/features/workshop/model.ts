import type { components } from "../../../../packages/contracts/api";

export type WorkContext=import("../showroom/directory").Context;
export type Appointment=components["schemas"]["WorkshopPlanningDetail"];
export type PlanningRow=components["schemas"]["WorkshopPlanningRow"];
export type Options=components["schemas"]["WorkshopPlanningOptions"];
export type Intake=components["schemas"]["ServiceIntakeDetail"];
export const calendar="/operatiuni/calendar",appointments="/operatiuni/programari",intake="/operatiuni/service";
export const zone="Europe/Bucharest";
export const appointmentStates={requested:"Solicitată",awaiting_confirmation:"În așteptare",confirmed:"Confirmată",
  in_progress:"În desfășurare",completed:"Finalizată",cancelled:"Anulată"} as const;
export const intakeStates={new:"Nouă",assessment:"În evaluare",waiting_customer:"În așteptare client",ready:"Programabilă",
  scheduled:"Programată",closed:"Soluționată",rejected:"Respinsă",cancelled:"Anulată"} as const;
export const categoryNames={intretinere:"Întreținere",frane:"Frâne",suspensie:"Suspensie",diagnoza:"Diagnoză",
  upgrade:"Accesorii și upgrade",sezonier:"Pregătire sezonieră",alta:"Alt serviciu"} as const;
export const vehicleTypes=["motocicletă","scuter","bicicletă","e-bike","ATV","SSV","snowmobil","jet ski","ambarcațiune","alt"] as const;
export const resourceTypes={bay:"Stand",lift:"Elevator",diagnostics:"Stație de diagnoză",equipment:"Echipament",other:"Altă resursă"} as const;
export const sources={website:"Website",phone:"Telefon",email:"Email",in_person:"În atelier",other:"Alt canal"} as const;
export const priority={low:"Scăzută",normal:"Normală",high:"Ridicată"} as const;
export const dayPattern=/^\d{4}-\d{2}-\d{2}$/;
export const shortDay=new Intl.DateTimeFormat("ro-RO",{day:"numeric",month:"short",timeZone:"UTC"});
export const weekDay=new Intl.DateTimeFormat("ro-RO",{weekday:"short",day:"numeric",month:"short",timeZone:"UTC"});
export function today() {return new Intl.DateTimeFormat("sv-SE",{timeZone:zone}).format(new Date());}
export function dateKey(value:string|undefined) {
  if (!value||!dayPattern.test(value)) return;
  const date=new Date(value+"T00:00:00Z");
  if (!Number.isNaN(+date)&&date.toISOString().slice(0,10)===value) return value;
}
export function move(day:string,days:number) {return new Date(Date.parse(day)+86400000*days).toISOString().slice(0,10);}
export function weekStart(day:string) {return move(day,-((new Date(day).getUTCDay()+6)%7));}
export function calendarRange(day:string,view:string) {
  if (view==="zi") return {from:day,to:day,step:1};
  if (view==="luna") {
    const first=day.slice(0,8)+"01";
    return {from:weekStart(first),to:move(weekStart(first),41),step:0};
  }
  return {from:weekStart(day),to:move(weekStart(day),6),step:7};
}
export function monthMove(day:string,direction:number) {
  const value=new Date(day.slice(0,8)+"01");value.setUTCMonth(value.getUTCMonth()+direction);
  return value.toISOString().slice(0,10);
}
export function hour(minutes:number|null|undefined) {
  return minutes==null?undefined:String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
}
export function serviceName(key:string) {return categoryNames[key as keyof typeof categoryNames]??"Categorie nespecificată";}
