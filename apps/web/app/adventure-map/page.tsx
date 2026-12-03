import { redirect } from "next/navigation";
import { discover } from "../../lib/home";
import { editorialHref } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";

export default async function AdventureMapEntry({ searchParams }: { searchParams: SearchParams }) {
  const { universe } = editorialQuery(await searchParams);
  redirect(editorialHref(discover("adventure-map"), { universe }));
}
