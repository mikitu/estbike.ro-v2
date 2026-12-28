import Link from "next/link";
import { createElement, type ReactNode } from "react";
import { renderPagination } from "../../../packages/ui/pagination";
import type { PageDestination } from "../../../packages/ui/pagination-model";

export function WebPagination({page,pageSize,total,hasMore,href,label,siblings,scroll,busy}: {
  page:number;pageSize:number;total?:number;hasMore?:boolean;href:(page:number)=>string;
  label?:string;siblings?:number;scroll?:boolean;busy?:boolean;
}) {
  const hrefFor=(destination:PageDestination)=>href("pageNumber" in destination?destination.pageNumber:page);
  return renderPagination<ReactNode>({theme:"web",page:{pageNumber:page,limit:pageSize,total,hasMore},hrefFor,label,siblings,scroll,busy,hideSingle:true},{
    element:createElement,
    link:({key,...options},child)=><Link {...options} key={key} prefetch={false}>{child}</Link>,
  });
}
