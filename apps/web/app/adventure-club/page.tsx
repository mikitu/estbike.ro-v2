import { redirect } from "next/navigation";
import { discover } from "../../lib/home";
import { editorialHref } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";

export default async function AdventureClubEntry({ searchParams }: { searchParams: SearchParams }) {
  const { universe } = editorialQuery(await searchParams);
  redirect(editorialHref(discover("adventure-club"), { universe }));
}
