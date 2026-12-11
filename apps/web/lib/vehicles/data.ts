import { universes, type UniverseId } from "../adventure";
import { normalizeSearch } from "../shop/types";
import { vehicleSegments, vehicleStatuses, vehicleTypes } from "./config";
import { suzukiAccessorySlugs,suzukiDefinitionId,suzukiDetail,suzukiGallery,suzukiVariants } from "./detail-data";
import type { VehicleBrand, VehicleDefinition, VehicleEntry, VehicleListing, VehicleVariant } from "./types";

const slugify=(value:string)=>normalizeSearch(value).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const brandsByUniverse={
  moto:["KTM","Honda","Suzuki","Royal Enfield","CFMOTO","KYMCO","Yamaha"],
  velo:["Trek","Kross","Scott","Orbea","Cube","Giant"],
  "atv-ssv":["CFMOTO","Can-Am","Polaris","Yamaha","Segway Powersports"],
  snow:["Ski-Doo","Lynx","Polaris","Arctic Cat"],
  marine:["Sea-Doo","Yamaha","Kawasaki","Quicksilver","Bayliner"],
} as const satisfies Record<UniverseId,readonly string[]>;
const brands:VehicleBrand[]=[...new Set(Object.values(brandsByUniverse).flat())].map(name=>{
  const id=slugify(name);
  return {id,slug:id,name,universeIds:universes.map(item=>item.slug).filter(id=>(brandsByUniverse[id] as readonly string[]).includes(name)),
    description:"Selecție demonstrativă de modele "+name+" în showroomul EST BIKE ADVENTURE.",relationship:"demonstration",logo:id==="suzuki"?"vehicles/suzuki-detail/suzuki-logo.png":undefined};
});
const typeMapping={motocicleta:"motocicletă",scuter:"scuter",bicicleta:"bicicletă","e-bike":"e-bike",atv:"ATV",ssv:"SSV",utv:"SSV",snowmobil:"snowmobil","jet-ski":"jet ski",ambarcatiune:"ambarcațiune"} as const;
type TypeId=keyof typeof typeMapping;
const retail = (amount:number,currency:"EUR"|"RON")=>({amount:amount*100,currency,vat:"unverified" as const});
type Seed={brand:string;model:string;universe:UniverseId;type:TypeId;segment:string;year:number;amount:number;image:string;specs:VehicleDefinition["specs"];featuredRank?:number;manufacturerRank?:number;badge?:string;mode?:VehicleListing["mode"];availability?:VehicleVariant["availability"];code?:string;shopProductId?:string;representative?:true};
function create(seed:Seed,index:number):VehicleEntry{
  const brand=brands.find(item=>item.name===seed.brand)!;
  const slug=seed.code??slugify(seed.model);
  const id="demo-"+brand.id+"-"+slug;
  const reference=id===suzukiDefinitionId;
  const definition:VehicleDefinition={
    id,brandId:brand.id,slug,universe:seed.universe,typeId:seed.type,type:typeMapping[seed.type],manufacturer:brand.name,
    model:seed.model,year:String(seed.year),segment:seed.segment,
    description: seed.representative ? "Exemplu de configurare din colecția demonstrativă "+brand.name+". Denumirea, fotografia și fișa tehnică ilustrează filtrarea și compararea modelelor." : seed.model+" în universul "+universes.find(item=>item.slug===seed.universe)?.name+". Explorează configurațiile și cere informații pentru o ofertă actuală.",
    image:seed.image,gallery:reference?suzukiGallery.map(image=>image.src):[seed.image],specs:seed.specs,verified:false,
    ...(reference?{detail:suzukiDetail,oemAccessoryIds:suzukiAccessorySlugs,testRideLocationIds:["constanta","campina"]}:{}),
    accessoryIds:reference?suzukiAccessorySlugs:seed.manufacturerRank?[]:seed.universe==="moto"?["kriega-r30","cardo-packtalk-edge"]:seed.universe==="velo"?["garmin-edge-840","lezyne-pro-drive-1600"]:seed.universe==="atv-ssv"?["warn-vrx-45","rigid-sr-series-20"]:seed.universe==="snow"?["sena-50c-snow"]:["ortlieb-dry-bag-30l"],
  };
  const price=retail(seed.amount,seed.universe==="velo"?"RON":"EUR");
  const mode=seed.mode??(["quote_required","availability_confirmation","enquiry_only","quote_required"] as const)[index%4];
  const availability=seed.availability??vehicleStatuses[index%vehicleStatuses.length][0];
  const locationIds=availability==="in-stock"?[index%2===0?"constanta":"campina"]:availability==="unavailable"?[]:["furnizor"];
  const colours=seed.universe==="moto"?["Culoarea ilustrată","Negru"]:["Culoarea ilustrată","Grafit"];
  const variants:readonly VehicleVariant[]=reference?suzukiVariants:colours.slice(0,seed.shopProductId?1:2).map((colour,position)=>({
    id:id+"-v"+(position+1),version:position===0?"Standard":"Alternativă demonstrativă",colour,year:definition.year,
    availability:position===0?availability:"confirm",locationIds:position===0?locationIds:["furnizor"],stockQuantity:position===0&&availability==="in-stock"?1+index%3:undefined,inventorySource:"demo",
    ...(position>0&&mode==="direct_purchase"?{mode:"availability_confirmation" as const}:{}),
  }));
  return {brand,definition,listing:{id:"lista-"+id,definitionId:id,mode,price:mode==="enquiry_only"&&index%3===0?undefined:price,
    variants,primaryVariantId:variants[0].id,featuredRank:seed.featuredRank,manufacturerRank:seed.manufacturerRank,badge:seed.badge,shopProductId:seed.shopProductId,isDemo:true}};
}

const motoSpecs=(cilindree:number,putere:number,tipMotor="Doi cilindri")=>({cilindree,putere,transmisie:"Manuală",tipMotor});
const featured:Seed[]=[
  {brand:"KTM",model:"890 Adventure R",universe:"moto",type:"motocicleta",segment:"adventure",year:2023,amount:15990,image:"garage/garage-ktm-890-adventure-r.webp",specs:motoSpecs(889,105),availability:"confirm",mode:"quote_required",featuredRank:1,badge:"Selecție demo"},
  {brand:"Honda",model:"Africa Twin 1100",universe:"moto",type:"motocicleta",segment:"adventure",year:2026,amount:17490,image:"vehicles/honda-africa-twin-1100.webp",specs:motoSpecs(1084,102),availability:"on-order",mode:"quote_required",featuredRank:2},
  {brand:"Suzuki",model:"V-Strom 800DE",code:"vstrom-800de",universe:"moto",type:"motocicleta",segment:"adventure",year:2024,amount:12990,image:"vehicles/suzuki-vstrom-800de.webp",specs:{...motoSpecs(776,84),trepte:6,rezervor:20,greutate:230,inaltimeSa:855,roataFata:21},availability:"confirm",mode:"quote_required",featuredRank:3,manufacturerRank:1},
  {brand:"Royal Enfield",model:"Himalayan 450",universe:"moto",type:"motocicleta",segment:"adventure",year:2025,amount:6490,image:"vehicles/royal-enfield-himalayan-450.webp",specs:motoSpecs(452,40,"Monocilindru"),availability:"preorder",mode:"quote_required",featuredRank:4},
  {brand:"KTM",model:"390 Adventure",universe:"moto",type:"motocicleta",segment:"adventure",year:2024,amount:6999,image:"vehicles/ktm-390-adventure.webp",specs:motoSpecs(373,44,"Monocilindru"),availability:"in-stock",mode:"quote_required",featuredRank:5},
  {brand:"CFMOTO",model:"800MT Explore",universe:"moto",type:"motocicleta",segment:"touring",year:2025,amount:11490,image:"vehicles/cfmoto-800mt-explore.webp",specs:motoSpecs(799,91),availability:"confirm",mode:"quote_required",featuredRank:6},
  {brand:"Trek",model:"Fuel EX 8",universe:"velo",type:"bicicleta",segment:"mtb",year:2024,amount:18999,image:"garage/garage-trek-fuel-ex-8.webp",specs:{cadru:"Aluminiu",roti:"29″",marimeCadru:"M",suspensie:"Integrală",asistenta:"Nu"},mode:"quote_required",shopProductId:"trek-fuel-ex-8",availability:"in-stock",featuredRank:7},
  {brand:"Can-Am",model:"Maverick Trail",universe:"atv-ssv",type:"ssv",segment:"utility",year:2025,amount:17900,image:"universes/atv-ssv.webp",specs:{cilindree:800,locuri:2,tractiune:"4×4"},mode:"availability_confirmation",featuredRank:8},
  {brand:"Ski-Doo",model:"Summit",universe:"snow",type:"snowmobil",segment:"mountain",year:2025,amount:19700,image:"universes/snow.webp",specs:{cilindree:850,tipMotor:"Doi timpi"},mode:"enquiry_only",featuredRank:9},
  {brand:"Sea-Doo",model:"GTX",universe:"marine",type:"jet-ski",segment:"recreational",year:2025,amount:16600,image:"disciplines/marine-jet-ski.webp",specs:{putere:170,locuri:3,tipMotor:"Patru timpi"},mode:"quote_required",featuredRank:10},
];

const suzukiRange=[
  ["vstrom-1050de","V-Strom 1050DE","adventure",2025,16490,1037,107],
  ["gsx-s1000gx","GSX-S1000GX","touring",2025,15490,999,152],
  ["gsx-8s","GSX-8S","street",2025,8790,776,83],
  ["sv650","SV650","street",2024,7490,645,73],
  ["hayabusa","Hayabusa","sport",2025,17990,1340,190],
] as const;
const manufacturerModels: Seed[]=suzukiRange.map(([code,model,segment,year,amount,cilindree,putere],index)=>({
  brand:"Suzuki",universe:"moto",type:"motocicleta",code,model,segment,year,amount,
  image:"vehicles/manufacturers/suzuki-"+code+".webp",
  specs:motoSpecs(cilindree,putere,index===1||index===4?"Patru cilindri":"Doi cilindri"),
  availability:"confirm",mode:"quote_required",manufacturerRank:index+2,
}));

const families={moto:["Ridge","Traverse","Horizon","City","Summit","Trail","Coast"],velo:["Ridge","Gravelway","Sprint","Urban","Tour","Lift"],"atv-ssv":["Range","Traverse","Trail","Utility","Explore"],snow:["Alpine","Drift","Trail","Tundra"],marine:["Lagoon","Coast","Wave","Harbour","Blue"]};
const targets={moto:50,velo:40,"atv-ssv":25,snow:15,marine:20};
const genericImages:Record<UniverseId,readonly string[]>={
  moto:["vehicles/ktm-390-adventure.webp","vehicles/honda-africa-twin-1100.webp","vehicles/suzuki-vstrom-800de.webp","universes/moto.webp"],
  velo:["garage/garage-trek-fuel-ex-8.webp","disciplines/velo-road.webp","disciplines/velo-gravel.webp","disciplines/velo-e-bike.webp"],
  "atv-ssv":["disciplines/atv-recreational.webp","disciplines/atv-sport.webp","disciplines/ssv-utility.webp"],
  snow:["disciplines/snow-snowmobile.webp","universes/snow.webp"],
  marine:["disciplines/marine-jet-ski.webp","disciplines/marine-boats.webp"],
};
function generic(universe:UniverseId,index:number):Seed{
  const family=families[universe];
  const brandNames=brandsByUniverse[universe];
  const segments=vehicleSegments[universe];
  const types=vehicleTypes[universe];
  const type=types[(universe==="moto"?Math.floor(index/9):index)%types.length][0] as TypeId;
  const specsByUniverse:Record<UniverseId,VehicleDefinition["specs"]>={
    moto:motoSpecs(type==="scuter"?125+(index%5)*50:300+(index%11)*80,15+(index%13)*9,index%2?"Monocilindru":"Doi cilindri"),
    velo:{cadru:index%3?"Aluminiu":"Carbon",roti:["27,5″","29″","28″"][index%3],marimeCadru:["S","M","L","XL"][index%4],suspensie:index%3?"Față":"Rigidă",asistenta:type==="e-bike"?"Da":"Nu",...(type==="e-bike"?{baterie:400+index%5*100}:{})},
    "atv-ssv":{cilindree:400+index%8*70,putere:38+index%6*7,tractiune:index%4?"4×4":"2×4",locuri:type==="atv"?1:2+index%3},
    snow:{cilindree:550+index%7*50,tipMotor:index%3?"Doi timpi":"Patru timpi",putere:65+index%7*12},
    marine:{putere:65+index%10*15,locuri:type==="jet-ski"?1+index%3:4+index%4,tipMotor:index%2?"Patru timpi":"Electric demonstrativ"},
  };
  const specs=specsByUniverse[universe];
  if(universe==="moto"&&type==="scuter")Object.assign(specs,{transmisie:"Automată"});
  const image=type==="scuter"?"vehicles/urban-scooter-demo.webp":universe==="marine"?genericImages.marine[type==="jet-ski"?0:1]:genericImages[universe][index%genericImages[universe].length];
  const amounts={moto:2390+index*345,velo:1490+index*411,"atv-ssv":4890+index*615,snow:9900+index*690,marine:6990+index*530};
  return {brand:brandNames[(index+Math.floor(index/brandNames.length))%brandNames.length],model:family[index%family.length]+" "+(100+index*20)+" Demo",universe,type,
    segment:universe==="moto"&&type==="scuter"?"urban":segments[index%segments.length][0],year:2023+index%4,amount:amounts[universe],image,specs,representative:true};
}
const entries=[...featured,...universes.flatMap(({slug})=>Array.from({length:targets[slug]-featured.filter(item=>item.universe===slug).length},(_,index)=>generic(slug,index))),...manufacturerModels].map(create);
const byId=new Map(entries.map(item=>[item.definition.id,item]));
const byPath=new Map(entries.map(item=>[item.brand.slug+"/"+item.definition.slug,item]));
export const vehicleRepository={
  all:()=>entries as readonly VehicleEntry[],
  definitions:()=>entries.map(item=>item.definition),
  brands:()=>brands as readonly VehicleBrand[],
  byId:(id:string)=>byId.get(id),
  byShopProduct:(id:string)=>entries.find(entry=>entry.listing.shopProductId===id),
  byPath:(brand:string,model:string)=>byPath.get(brand+"/"+(brand==="suzuki"&&model==="v-strom-800de"?"vstrom-800de":model)),
  brand:(key:string)=>brands.find(item=>item.slug===key),
  featured:()=>entries.filter(item=>item.listing.featuredRank!==undefined),
};
