import type { UniverseId } from "../adventure";
type VehicleEvent="directory-view"|"directory-universe"|"directory-type"|"directory-search"|"directory-filter"|"directory-sort"|"directory-view-mode"|"directory-brand"|"directory-empty"|"directory-consultation"|"opened"|"universe"|"filter"|"sort"|"view"|"model"|"manufacturer"|"manufacturer-tab"|"manufacturer-enquiry"|"favorite"|"comparison"|"compare-open"|"offer"|"availability"|"recommendation"|"kit"|"service"|"garage"|"gallery-image"|"gallery-open"|"variant"|"specs"|"accessories"|"accessory"|"configuration"|"document-view"|"document-download"|"test-ride";
export function trackVehicle(event:VehicleEvent, context?: { universe?:UniverseId;model?:string;entry?:string;tab?:string;source?:string;value?:string;count?:number }){
  window.dispatchEvent(new CustomEvent("estbike:vehicle",{detail:{event,...context}}));
}
