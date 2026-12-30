"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck } from "lucide-react";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { saveSection, type Change } from "./actions";
import { SpecificationsWorkspace, type SpecificationDraft } from "./specifications";
import { CatalogueBulkDialog } from "../product-catalogue/operations";
import { categoryHierarchy, type Category } from "../catalogue-taxonomy/model";
import { ProductEditorHeader } from "./product-header";
import { ProductNavigation } from "./product-navigation";
import { ProductCommandCentre } from "./command-centre";
import { ProductIdentityEditor } from "./identity-editor";
import { canOpenProductWorkspace, productWorkspaceHref } from "./navigation";
import type { OverviewCompatibility } from "./command-data";
import { InventoryWorkspace } from "./inventory-workspace";
import { PricingWorkspace } from "./pricing-workspace";
import { ProductAudit } from "./product-audit";
import { SeoWorkspace } from "./seo";
import { PublicationDialog, type PublicationAction } from "./publication";
import { CustomerFeedback } from "./customer-feedback";
import { CompatibilityWorkspace } from "./compatibility";
import { MediaPanel } from "./media";
import { Merchandising } from "./relationships";
import { Variants } from "./variants";
import {
  type Directory,
  type Product,
  type Workspace,
  type Tab,
} from "./types";
import "./workspace.css";

type Props = {
  p: Product;
  data: Workspace;
  brands: (Directory & { isDemo: boolean })[];
  categories: Category[];
  principal: Principal;
  site: string;
  tab: Tab;
  initialVariant?: string;
  edit: boolean;
  variantSaved?: boolean;
  compatibility?: Promise<OverviewCompatibility>;
};
type SaveFeedback = { kind: "success" | "error"; message: string };

export function ProductWorkspace(props: Props) {
  const [feedback, setFeedback] = useState<SaveFeedback | null>(
    props.variantSaved ? { kind: "success", message: "Opțiunile SKU au fost salvate." } : null,
  );
  return (
    <ProductWorkspaceForm
      key={[props.p.version, props.edit, props.initialVariant].join("/")}
      {...props}
      feedback={feedback}
      setFeedback={setFeedback}
    />
  );
}

function ProductWorkspaceForm({
  p,
  data,
  brands,
  categories,
  principal,
  site,
  tab,
  initialVariant,
  edit,
  compatibility,
  feedback,
  setFeedback,
}: Props & { feedback: SaveFeedback | null; setFeedback: (feedback: SaveFeedback | null) => void }) {
  const router = useRouter(),
    [dirty, mark] = useState(false),
    [pending, transition] = useTransition(),
    [converting, setConverting] = useState(false),
    [editing, setEditing] = useState(edit),
    [publicationAction, setPublicationAction] = useState<PublicationAction>();
  const [specs, setSpecs] = useState<SpecificationDraft[]>(data.specifications),
    [related, setRelated] = useState(data.related),
    [complementary, setComplementary] = useState(data.complementary);
  const form = useRef<HTMLFormElement>(null);
  const enabled = (perm: string) => principal.permissions.includes(perm);
  const can = enabled("products.manage");
  const visible = canOpenProductWorkspace(principal, tab);
  const canConvert = p.isDemo && hasAllPermissions(principal, ["products.read", "products.manage", "catalogue.bulk"]);
  const publish = enabled("products.publish") && data.publication
    ? () => setPublicationAction("publish") : undefined;
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const follow = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (
        a instanceof HTMLAnchorElement &&
        a.target !== "_blank" &&
        a.href !== location.href &&
        !confirm("Părăsești fișa fără să salvezi modificările?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const traversing = (event: Event) => {
      const navigation = event as Event & { navigationType?: string };
      if (
        navigation.navigationType === "traverse" &&
        event.cancelable &&
        !confirm("Părăsești fișa fără să salvezi modificările?")
      )
        event.preventDefault();
    };
    const browserNavigation = (window as Window & { navigation?: EventTarget }).navigation;
    browserNavigation?.addEventListener("navigate", traversing);
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", follow, true);
    return () => {
      browserNavigation?.removeEventListener("navigate", traversing);
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", follow, true);
    };
  }, [dirty]);
  function setDirty(value: boolean) {
    mark(value);
    if (value && feedback?.kind === "success") setFeedback(null);
  }

  const reset = () => {
    setSpecs(data.specifications);
    setRelated(data.related);
    setComplementary(data.complementary);
    form.current?.reset();
    setEditing(false);
    mark(false);
    setFeedback(null);
  };
  function save() {
    if (pending) return;
    setFeedback(null);
    let change: Change;
    const expectedVersion = p.version;
    if (tab === "general") {
      if (!form.current?.reportValidity()) return;
      const f = new FormData(form.current),
        s = (k: string) => String(f.get(k) ?? ""),
        tags = (k: string) =>
          s(k)
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
      change = {
        section: "identity",
        expectedVersion,
        sku: s("sku"),
        manufacturerPartNumber: s("mpn"),
        subcategory: s("subcategory"),
        name: s("name"),
        categoryId: s("categoryId"),
        brandId: s("brandId") || null,
        description: s("description"),
        shortDescription: s("shortDescription"),
        storefront: {
          ...p.storefront,
          universeIds: f.getAll("universe").map(String) as Product["storefront"]["universeIds"],
          productTypes: tags("types"),
          materials: tags("materials"),
          ridingStyles: tags("styles"),
        },
      };
    } else if (tab === "specificatii") {
      if (specs.some((s) => !s.name.trim() || !s.value.trim())) {
        setFeedback({ kind: "error", message: "Completează denumirea și valoarea fiecărui atribut." });
        return;
      }
      change = {
        section: "specifications",
        expectedVersion,
        specifications: specs.map(({ name, value, attributeId, visible }) => ({
          name,
          value,
          attributeId,
          visible,
        })),
      };
    } else if (tab === "asociate")
      change = {
        section: "relations",
        expectedVersion,
        relatedProductIds: related.map((c) => c.key),
        complementaryProductIds: complementary.map((c) => c.key),
      };
    else return;
    transition(async () => {
      const result = await saveSection(p.id, change);
      if (!result.ok) {
        setFeedback({ kind: "error", message: result.message });
        return;
      }
      mark(false);
      setEditing(false);
      setFeedback({ kind: "success", message: "Modificările au fost salvate." });
      if (window.location.pathname + window.location.search !== productWorkspaceHref(p.id, tab)) {
        window.history.replaceState(null, "", productWorkspaceHref(p.id, tab));
      }
      router.refresh();
    });
  }
  const saves = dirty && (tab === "specificatii" || tab === "asociate") && (
    <div className="pim-tools">
      <button disabled={pending} onClick={reset}>Anulează</button>
      <button disabled={pending} className="pim-primary" onClick={save}>
        {pending ? "Se salvează…" : "Salvează modificările"}
      </button>
    </div>
  );
  function closeIdentity() {
    if (pending || (dirty && !confirm("Închizi fișa de editare fără să salvezi modificările?"))) return;
    reset();
    if (edit) {
      const location = new URL(window.location.href);
      location.searchParams.delete("actiune");
      window.history.replaceState(null, "", location.pathname + location.search + location.hash);
    }
  }
  return (
    <div className="pim" inert={pending}>
      <ProductEditorHeader
        product={p}
        data={data}
        site={site}
        publish={data.publication?.status !== "published" ? publish : undefined}
        convert={canConvert ? () => setConverting(true) : undefined}
        busy={dirty}
      />
      <ProductNavigation product={p} data={data} tab={tab} principal={principal}
        relatedCount={related.length + complementary.length} />
      {feedback && !(tab === "general" && editing) && (
        <div
          className="pim-save-feedback"
          data-kind={feedback.kind}
          role={feedback.kind === "error" ? "alert" : "status"}
        >
          {feedback.kind === "error" ? (
            <CircleAlert size={19} aria-hidden="true" />
          ) : (
            <CircleCheck size={19} aria-hidden="true" />
          )}
          <div>
            {feedback.kind === "error" ? (
              <>
                <strong>Salvarea a eșuat</strong>
                <p>{feedback.message}</p>
              </>
            ) : (
              <strong>{feedback.message}</strong>
            )}
          </div>
        </div>
      )}
      {saves}
      {!visible && <section className="pim-card"><h2>Acces restricționat</h2>
        <p>Contul tău nu poate consulta această secțiune a produsului.</p></section>}
      {visible && tab === "general" && <>
        <ProductCommandCentre product={p} data={data} site={site} principal={principal} compatibility={compatibility}
          edit={() => setEditing(true)} publish={publish} locked={dirty} />
        {editing && can && <ProductIdentityEditor product={p} data={data} brands={brands} categories={categories}
          form={form} dirty={dirty} pending={pending} error={feedback?.kind === "error" ? feedback.message : undefined}
          changed={() => setDirty(true)} save={save} close={closeIdentity} />}
      </>}
      {visible && tab === "media" && (
        <MediaPanel
          item={p}
          data={data}
          site={site}
          can={can}
          dirty={setDirty}
          saved={(message) => {
            setFeedback({ kind: "success", message });
            router.refresh();
          }}
          reload={() => router.refresh()}
        />
      )}
      {visible && tab === "specificatii" && (
        <SpecificationsWorkspace
          product={p}
          data={data}
          specs={specs}
          site={site}
          can={can}
          dirty={dirty}
          set={(rows) => {
            setSpecs(rows);
            setDirty(true);
          }}
          saved={(message) => {
            setFeedback({ kind: "success", message });
            router.refresh();
          }}
        />
      )}
      {visible && tab === "sku" && (
        <>
          <Variants
            p={p}
            principal={principal}
            initial={initialVariant}
            data={data}
            site={site}
            mark={setDirty}
            saved={(message) => {
              setFeedback({ kind: "success", message });
              router.refresh();
            }}
          />
        </>
      )}
      {visible && tab === "asociate" && (
        <Merchandising product={p} data={data} site={site} brands={brands} categories={categories} can={can}
          related={related} complementary={complementary} set={(group, cards) => {
            (group === "related" ? setRelated : setComplementary)(cards);
            setDirty(true);
          }} />
      )}
      {visible && tab === "preturi" && (
        <PricingWorkspace product={p} data={data} site={site} principal={principal} mark={setDirty} />
      )}
      {visible && tab === "stocuri" && (
        <InventoryWorkspace product={p} data={data} site={site} principal={principal} mark={setDirty} />
      )}
      {visible && tab === "compatibilitate" && <CompatibilityWorkspace product={p}
        canReview={principal.permissions.includes("compatibility.review")} canConfigure={can} mark={setDirty}
        onSettingsSaved={message => {
          setFeedback({ kind: "success", message });
          router.refresh();
        }} />}
      {visible && tab === "recenzii" && <CustomerFeedback data={data} />}
      {visible && tab === "publicare" && (data.seo && data.publication
        ? <SeoWorkspace product={p} data={data} site={site} canEdit={can} canPublish={enabled("products.publish")}
            mark={setDirty} openPublication={setPublicationAction} saved={message => {
              setFeedback({ kind: "success", message });
              router.refresh();
            }} />
        : <section className="pim-card"><h2>SEO și publicare</h2><p>Actualizează API-ul pentru a încărca această secțiune.</p></section>)}
      {canConvert && converting && !dirty && (
        <ProductConversion p={p} brands={brands} categories={categories}
          close={() => setConverting(false)}
          completed={() => {
            setConverting(false);
            setFeedback({ kind: "success", message: "Produsul și variantele sale sunt acum reale. Produsul nu este publicat." });
            router.refresh();
          }} />
      )}
      {publicationAction && <PublicationDialog product={p} data={data} action={publicationAction}
        close={() => setPublicationAction(undefined)} saved={message => {
          setFeedback({ kind: "success", message });
          router.refresh();
        }} />}
      {visible && tab === "istoric" && <ProductAudit history={data.history} productId={p.id} canView={can} />}
    </div>
  );
}

function ProductConversion({ p, categories, brands, close, completed }: Pick<Props, "p" | "categories" | "brands"> & {
  close: () => void; completed: () => void;
}) {
  const category = categories.some(item => item.id === p.categoryId && item.isDemo);
  const brand = brands.some(item => item.id === p.brandId && item.isDemo);
  const hierarchy = category ? categoryHierarchy(categories) : undefined;
  return <CatalogueBulkDialog
    targets={[{ id: p.id, version: p.version }]}
    convert={{ category, brand, productName: p.name }}
    options={{
      manage: true, publish: false,
      brands: brand ? brands.filter(item => !item.isDemo) : [],
      categories: hierarchy ? categories.filter(item => !item.isDemo).map(item => ({
        id: item.id, name: [...(hierarchy.ancestors.get(item.id) ?? []), item].map(entry => entry.name).join(" / "),
      })) : [],
    }}
    close={close} completed={completed}
  />;
}
