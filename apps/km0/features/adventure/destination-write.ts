import type { AdventureRecord } from "./config";
import { preparationLabels, type DestinationDetails, type DestinationWrite } from "./destination-contract";

function value(form:FormData,name:string) {
  const entry=form.get(name);
  return typeof entry==="string" ? entry.trim() : "";
}

function values(form:FormData,name:string) {
  return form.getAll(name).flatMap(entry=>typeof entry==="string"&&entry.trim()?[entry.trim()]:[]);
}

export function destinationContent(form:FormData, previous?:AdventureRecord):DestinationWrite {
  const read=(name:string)=>value(form,name);
  const optional=(name:string)=>read(name)||undefined;
  const number=(name:string)=>optional(name)===undefined?undefined:Number(read(name));
  const names=(prefix:string)=>values(form,`${prefix}-row`).map(id=>`${prefix}-${id}`);
  const ids=(name:string)=>[...new Set(values(form,name))];
  const tab=read("destinationTab")||"general";
  const {subtitle,...previousDetails}=previous?.details??{};
  const existing:DestinationWrite={
    kind:"destination",
    slug:previous?.slug??"",
    title:previous?.title??"",
    summary:previous?.summary??"",
    subtitle:typeof subtitle==="string"?subtitle:undefined,
    universes:previous?.universes??[],
    disciplines:previous?.disciplines??[],
    featured:previous?.featured??false,
    editorialConcept:false,
    blocks:previous?.blocks??[],
    links:previous?.links.filter(link=>link.role==="related").map(link=>({id:link.id,role:"related"}))??[],
    seoTitle:previous?.seoTitle??undefined,
    seoDescription:previous?.seoDescription??undefined,
    expectedRevision:number("revision"),
    details:previousDetails as DestinationDetails,
  };
  const details=(next:Partial<DestinationDetails>)=>({...existing.details,...next});
  const position=(latitudeName:string,longitudeName:string)=>{
    const latitude=number(latitudeName),longitude=number(longitudeName);
    return latitude===undefined&&longitude===undefined?undefined:{latitude:latitude??NaN,longitude:longitude??NaN};
  };
  switch (tab) {
    case "general":
      return {
        ...existing,slug:read("slug"),title:read("title"),summary:read("summary"),subtitle:optional("subtitle"),
        featured:form.has("featured"),universes:values(form,"universe") as DestinationWrite["universes"],
        disciplines:names("discipline").map(name=>({universe:read(`${name}-universe`) as DestinationWrite["universes"][number],discipline:read(`${name}-name`)})),
        details:details({activities:names("activity").map(read),seasons:names("season").map(read),recommendedSeason:optional("recommendedSeason")}),
      };
    case "editorial":
      return {...existing,
        blocks:names("editorial-block").map(name=>({
          type:read(`${name}-type`) as AdventureRecord["blocks"][number]["type"],heading:optional(`${name}-heading`),text:read(`${name}-text`),
        })),
        details:details({regionalStory:optional("regionalStory"),regionalHighlights:names("regional-highlight").map(read),
          highlights:names("highlight").map(name=>({
            kind:read(`${name}-kind`) as NonNullable<DestinationDetails["highlights"]>[number]["kind"],
            title:read(`${name}-title`),text:read(`${name}-text`),mediaId:optional(`${name}-mediaId`),
          })),
        }),
      };
    case "localizare": {
      const west=number("boundsWest"),south=number("boundsSouth"),east=number("boundsEast"),north=number("boundsNorth");
      const settlementMeters=number("settlementMeters"),minimumMeters=number("minimumMeters"),maximumMeters=number("maximumMeters");
      return {...existing,details:details({
        county:optional("county"),nationalPark:optional("nationalPark"),countryCode:optional("countryCode")?.toUpperCase(),
        region:optional("region"),locality:optional("locality"),geographySource:optional("geographySource"),
        geographyType:optional("geographyType"),surfaceHectares:number("surfaceHectares"),sortOrder:number("sortOrder"),
        position:position("latitude","longitude"),
        bounds:[west,south,east,north].some(coordinate=>coordinate!==undefined)?{west:west??NaN,south:south??NaN,east:east??NaN,north:north??NaN}:undefined,
        altitude:[settlementMeters,minimumMeters,maximumMeters].some(meters=>meters!==undefined)?{settlementMeters,minimumMeters,maximumMeters}:undefined,
        points:names("point").map(name=>({
          name:read(`${name}-name`),slug:optional(`${name}-slug`),description:optional(`${name}-description`),
          position:position(`${name}-latitude`,`${name}-longitude`),mediaId:optional(`${name}-mediaId`),
        })),
      })};
    }
    case "pregatire":
      return {...existing,details:details({preparation:(Object.keys(preparationLabels) as (keyof typeof preparationLabels)[]).flatMap(kind=>{
        const summary=read(`prep-${kind}-summary`),text=optional(`prep-${kind}-text`),url=optional(`prep-${kind}-url`);
        return summary||text||url?[{kind,summary,text,url}]:[];
      })})};
    case "asocieri":
      return {...existing,
        links:[...(existing.links??[]).filter(link=>!previous?.links.some(item=>item.id===link.id&&item.kind==="destination")),
          ...ids("relatedDestinationId").map(id=>({id,role:"related" as const}))],
        guideIds:ids("guideId"),routeIds:ids("routeId"),experienceIds:ids("experienceId"),collectionIds:ids("collectionId"),
      };
    case "media": {
      const x=number("heroFocalX"),y=number("heroFocalY");
      return {...existing,details:details({heroFocalPoint:x===undefined&&y===undefined?undefined:{x:x??NaN,y:y??NaN},
        featuredMediaId:optional("featuredMediaId"),videoMediaId:optional("videoMediaId"),
      })};
    }
    case "notificari":
      return {...existing,details:details({notificationEnabled:form.has("notificationEnabled")})};
    case "publicare":
      return {...existing,seoTitle:optional("seoTitle"),seoDescription:optional("seoDescription")};
    case "surse":
      return {...existing,details:details({
        verification:{status:read("verificationStatus") as NonNullable<DestinationDetails["verification"]>["status"],
          verifiedOn:optional("verifiedOn"),notes:optional("verificationNotes")},
        sources:names("source").map(name=>({label:read(`${name}-label`),url:read(`${name}-url`),verifiedOn:optional(`${name}-verifiedOn`)})),
      })};
    default:
      return existing;
  }
}
