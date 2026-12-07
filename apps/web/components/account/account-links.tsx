import Link from "next/link";
import { accountCurrent, accountLinks, type AccountLinkKey } from "../../lib/account-navigation";

export function AccountNavigationLinks({items,pathname,onSelect}:{
  items:readonly AccountLinkKey[];
  pathname:string;
  onSelect?:(key:AccountLinkKey)=>void;
}){
  return items.map(key=>{
    const item=accountLinks[key];
    const onClick=onSelect ? ()=>onSelect(key) : undefined;
    const note="note" in item?item.note:undefined;
    const content=<><item.Icon aria-hidden="true" /><span>{item.label}</span>{note&&<small>{note}</small>}</>;
    if(item.href.startsWith("https://"))return <a key={key} href={item.href} onClick={onClick}>{content}</a>;
    return <Link key={key} href={item.href} aria-current={accountCurrent(pathname,key)} onClick={onClick}>{content}</Link>;
  });
}
