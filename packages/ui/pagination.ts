import { cursorPagination, numberedPagination, paginationSlots, type CursorPage, type NumberedPage, type PageDestination } from "./pagination-model";

type Props<Node> = {
  theme: "web" | "km0";
  page?: NumberedPage;
  cursor?: CursorPage;
  hrefFor?: (destination: PageDestination) => string;
  move?: (destination: PageDestination) => void;
  controls?: Node;
  compact?: boolean;
  busy?: boolean;
  error?: boolean;
  label?: string;
  hideSingle?: boolean;
  siblings?: number;
  scroll?: boolean;
};

type LinkProps = { href:string; scroll?:boolean; className:string; title:string; "aria-label":string; key?:number };
type Renderers<Node> = {
  element: (tag:string, props:Record<string,unknown>|null, ...children:(Node|string|number|null|undefined)[])=>Node;
  link: (props:LinkProps, child:Node|number|undefined)=>Node;
};
type Icon = "previous" | "next" | "first" | "last";
const iconPaths: Record<Icon,string> = {
  previous:"m15 18-6-6 6-6",
  next:"m9 18 6-6-6-6",
  first:"m11 17-5-5 5-5m7 10-5-5 5-5",
  last:"m6 17 5-5-5-5m7 10 5-5-5-5",
};

export function renderPagination<Node>({theme,page,cursor,hrefFor,move,controls,compact,busy,error,
  label="Paginare",hideSingle,siblings=1,scroll}:Props<Node>,{element,link}:Renderers<Node>) {
  const numbered=page?numberedPagination(page):undefined;
  const model=numbered??cursorPagination(cursor??{});
  const disabled=Boolean(busy||error||cursor?.error);
  if (!disabled&&hideSingle&&!model.previous&&!model.next&&!controls) return null;

  function control(title:string,target:PageDestination|undefined,icon?:Icon,value?:number,current?:boolean) {
    const child=icon?element("svg",{
      width:16,height:16,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",
      strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":true,
    },element("path",{d:iconPaths[icon]})):value;
    const shared={className:"est-pagination__control",title,"aria-label":title,key:value};
    if (current) return element("span",{...shared,"aria-current":"page"},child);
    if (target&&!disabled&&hrefFor) return link({...shared,href:hrefFor(target),scroll},child);
    const activate=target&&!disabled&&move?()=>move(target):undefined;
    return element("button",{...shared,type:"button",disabled:!activate,onClick:activate},child);
  }

  const slots=numbered?compact?[numbered.current]:paginationSlots(numbered.current,numbered.last,siblings,Boolean(numbered.next)):[];
  const administrative=theme==="km0";
  const range=administrative?element("span",{className:"km0-page-range","aria-live":"polite"},disabled?undefined:model.range):null;
  const pages=numbered?slots.map(value=>typeof value==="number"?control(`Pagina ${value}`,
    value===numbered.current-1?numbered.previous:value===numbered.current+1?numbered.next:numbered.target(value),
    undefined,value,value===numbered.current):element("span",{key:value,className:"est-pagination__gap","aria-hidden":true},"…")):[];
  const buttons=element("div",{className:"est-pagination__buttons"},
    administrative&&!compact&&numbered?control("Prima pagină",numbered.first,"first"):null,
    control("Pagina anterioară",model.previous,"previous"),
    ...pages,
    control("Pagina următoare",model.next,"next"),
    administrative&&!compact&&numbered?.last!==undefined?control("Ultima pagină",numbered.end,"last"):null);
  return element("nav",{
    className:administrative?"est-pagination km0-pagination":"est-pagination","data-theme":theme,
    "data-compact":compact||undefined,"aria-label":label,"aria-busy":busy||undefined,
  },range,element("div",{className:administrative?"km0-page-tools":undefined},controls,buttons));
}
