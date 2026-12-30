import { registerCounts } from "../lib/register-counts";
import { ActionLink } from "./actions";

export async function StatusLinks({page,options,link}:{
  page:object; options:Record<string,string>; link:(key:string)=>string;
}) {
  const entries=Object.entries(options);
  const totals=await registerCounts(page,"status")?.(entries.map(([key])=>["status",key]));
  return <>{entries.map(([key,label],i)=>{
    const count=totals?.[i];
    return count===0 ? <button type="button" className="km0-action" disabled key={key}>{label} (0)</button>
      : <ActionLink key={key} href={link(key)}>{label}{count!=null && " ("+count.toLocaleString("ro-RO")+")"}</ActionLink>;
  })}</>;
}
