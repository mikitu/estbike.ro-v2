import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditorialArticle } from "../../../../components/editorial/article";
import { loadArticle } from "../../../../lib/editorial/api";
import { articlePath, journalPath } from "../../../../lib/editorial/links";

type Props = { params: Promise<{slug:string}> };

export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {slug} = await params;
  const {article} = await loadArticle(slug);
  if (!article) return { title:"Articol Adventure Hub",robots:{index:false,follow:false} };
  const {document:doc} = article;
  const og = article.media.find(item=>item.mediaRef===doc.ogMedia?.mediaRef) ?? article.hero;
  const title = doc.seoTitle ?? doc.title;
  const description = doc.seoDescription ?? doc.summary;
  return {
    title,description,alternates:{canonical:articlePath(slug)},robots:{index:!article.isDemo,follow:!article.isDemo},
    authors:doc.author?[{name:doc.author}]:undefined,
    openGraph:{url:articlePath(article.slug),type:"article",title,description,locale:"ro_RO",publishedTime:article.publishedAt??undefined,
      modifiedTime:article.updatedAt,images:og?[{url:og.href,alt:og.alt}]:undefined},
  };
}

export default async function ArticlePage({params}:Props) {
  const {slug} = await params;
  const result = await loadArticle(slug);
  if (result.missing) notFound();
  if (!result.article) return <main id="continut" className="shell site-panel">
    <h1>Articol indisponibil momentan</h1><a href={journalPath}>Înapoi la Articole &amp; Ghiduri</a>
  </main>;
  const {article} = result;
  const markup = !article.isDemo && article.publishedAt ? {
    "@context":"https://schema.org","@type":"Article",headline:article.title,description:article.summary,
    datePublished:article.publishedAt,dateModified:article.updatedAt,
    author:article.author?{"@type":"Organization",name:article.author}:undefined,
    image:article.hero?.href,mainEntityOfPage:articlePath(article.slug),
  } : null;
  return <main>{markup && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(markup).replace(/</g,"\\u003c")}}/>}
    <EditorialArticle data={article}/>
  </main>;
}
