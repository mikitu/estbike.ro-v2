"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "../../../packages/api-client";
import { hasAllPermissions } from "./access";
import type { MutationResult } from "./mutation";
import { currencies, grants, locationCapabilities, type Operation, saleModes, universes, verdicts } from "./operations";
import { reference } from "./presentation";
import { requireSession } from "./session";
import type { Km0Api } from "./staff-api";

class InvalidForm extends Error {}

async function perform(api: Km0Api, operation: Operation, target: string | undefined, form: FormData): Promise<Record<string, string> | undefined> {
  function field(key: string) {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() || undefined : undefined;
  }
  function required(key: string) {
    const value = field(key);
    if (!value) throw new InvalidForm("Completează câmpurile obligatorii.");
    return value;
  }
  function number(key: string) {
    const raw = required(key);
    const value = Number(raw);
    if (!/^-?\d+$/.test(raw) || !Number.isSafeInteger(value)) throw new InvalidForm("Introdu un număr întreg valid.");
    return value;
  }
  function hundredths(key: string) {
    const value = required(key).replace(",", ".");
    if (!/^\d{1,13}(?:\.\d{1,2})?$/.test(value)) throw new InvalidForm("Introdu o valoare pozitivă sau zero, cu maximum două zecimale.");
    const [whole, fraction = ""] = value.split(".");
    return (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))).toString();
  }
  function id(key?: string) {
    const value = reference(key ? field(key) : target);
    if (!value) throw new InvalidForm("Introdu un identificator UUID valid.");
    return value;
  }
  function choice<const T extends string>(key: string, options: readonly T[]) {
    const value = options.find((option) => option === field(key));
    if (!value) throw new InvalidForm("Alege una dintre opțiunile disponibile.");
    return value;
  }
  function attributes(key: string): Record<string, string | boolean | number> {
    const raw = field(key);
    if (!raw) return {};
    try {
      const value: unknown = JSON.parse(raw);
      if (!value || typeof value !== "object" || Array.isArray(value) ||
        Object.values(value).some((entry) => !["string", "boolean", "number"].includes(typeof entry))) throw new Error();
      return value as Record<string, string | boolean | number>;
    } catch {
      throw new InvalidForm("Atributele trebuie introduse ca obiect JSON cu valori text, numerice sau booleene.");
    }
  }

  function supplierFields() {
    return {
      taxId: field("taxId"), contactName: field("contactName"), phone: field("phone"), email: field("email"),
      website: field("website"), documentationUrl: field("documentationUrl"), notes: field("notes"),
      integration: field("integration") ? choice("integration", ["csv", "api"]) : undefined,
    };
  }
  async function brandFields() {
    const file = form.get("brandFile");
    const url = field("brandUrl");
    const remove = form.has("removeLogo");
    const uploaded = file instanceof File && file.size > 0;
    if (Number(uploaded) + Number(Boolean(url)) + Number(remove) > 1) throw new InvalidForm("Alege o singură modificare pentru imagine.");
    if (uploaded && (file.size > 49152 || !["image/png", "image/jpeg", "image/webp"].includes(file.type))) {
      throw new InvalidForm("Alege o imagine PNG, JPEG sau WebP de maximum 48 KB sau introdu adresa HTTPS.");
    }
    const logo = uploaded ? "data:" + file.type + ";base64," + Buffer.from(await file.arrayBuffer()).toString("base64") : remove ? null : url;
    return { logo, description: field("brandDescription") ?? null };
  }
  function productFields() {
    const tags = (name: string) => [...new Set((field(name) ?? "").split(/[,\n]/).map(value => value.trim()).filter(Boolean))];
    return {
      name: required("name"), categoryId: id("categoryId"), description: field("description"),
      brandId: field("brandId") ? id("brandId") : null,
      storefront: {
        universeIds: universes.filter((universe) => form.getAll("universeIds").includes(universe)),
        productTypes: tags("productTypes"), materials: tags("materials"), ridingStyles: tags("ridingStyles"),
        allowPreorder: form.get("allowPreorder") === "on",
      },
    };
  }

  switch (operation) {
    case "assign":
      await api.post("/v1/staff/sales/enquiries/{id}/assignment", { params: { id: id() }, body: { staffId: id("staffId"), expectedVersion: number("version") } });
      break;
    case "confirm":
      await api.post("/v1/staff/workshop/appointments/{id}/confirm", { params: { id: id() }, body: { confirmedDate: required("confirmedDate"), expectedVersion: number("version"), note: field("note") } });
      break;
    case "customer":
      await api.post("/v1/staff/customers", { body: { name: required("name"), email: field("email"), phone: field("phone") } });
      break;
    case "manufacturer":
      await api.post("/v1/staff/manufacturers", { body: { name: required("name"), description: field("description") } });
      break;
    case "publishManufacturer":
      await api.post("/v1/staff/manufacturers/{id}/publish", { params: { id: id() } });
      break;
    case "vehicle":
      await api.post("/v1/staff/vehicles", { body: { manufacturerId: id("manufacturerId"), model: required("model"), universe: choice("universe", universes) } });
      break;
    case "vehicleVariant":
      await api.post("/v1/staff/vehicles/{id}/variants", { params: { id: id() }, body: {
        code: required("code"), label: required("label"), modelYear: number("modelYear"), specifications: attributes("specifications"), saleMode: choice("saleMode", saleModes),
      } });
      break;
    case "publishVehicle":
      await api.post("/v1/staff/vehicles/{id}/publish", { params: { id: id() } });
      break;
    case "renameCategory":
      await api.patch("/v1/staff/categories/{id}", { params: { id: id() }, body: { name: required("name"), expectedName: required("expectedName") } });
      break;
    case "renameBrand":
      await api.patch("/v1/staff/product-brands/{id}", { params: { id: id() }, body: {
        name: required("name"), expectedName: required("expectedName"), expectedVersion: number("version"), ...await brandFields(),
      } });
      break;
    case "renameSupplier":
      await api.patch("/v1/staff/suppliers/{id}", { params: { id: id() }, body: {
        name: required("name"), expectedName: required("expectedName"), expectedVersion: number("version"), profile: supplierFields(),
      } });
      break;
    case "category": {
      const category = await api.post("/v1/staff/categories", { body: { name: required("name"), parentId: field("parentId") ? id("parentId") : undefined } });
      return { category: category.id };
    }
    case "product": {
      const product = await api.post("/v1/staff/products", { body: productFields() });
      return { produs: product.id };
    }
    case "editProduct": {
      const product = await api.patch("/v1/staff/products/{id}", { params: { id: id() }, body: {
        ...productFields(), expectedVersion: number("version"),
      } });
      return { produs: product.id };
    }
    case "productBrand": {
      const brand = await api.post("/v1/staff/product-brands", { body: { ...await brandFields(), name: required("name") } });
      return { brand: brand.id };
    }
    case "variantOptions": {
      const product = await api.patch("/v1/staff/products/{id}/variants/{variantId}", {
        params: { id: id(), variantId: id("variantId") },
        body: { size: field("size") ?? null, colour: field("colour") ?? null, expectedVersion: number("version") },
      });
      return { produs: product.id };
    }
    case "sku": {
      const size = field("size");
      const colour = field("colour");
      await api.post("/v1/staff/products/{id}/variants", { params: { id: id() }, body: {
        sku: required("sku"), label: required("label"), attributes: { ...(size && { size }), ...(colour && { colour }) },
      } });
      break;
    }
    case "publishProduct":
      await api.post("/v1/staff/products/{id}/publish", { params: { id: id() } });
      break;
    case "supplier": {
      const supplier = await api.post("/v1/staff/suppliers", { body: { profile: supplierFields(), code: required("code"), name: required("name") } });
      return { supplier: supplier.id };
    }
    case "stageImport": {
      const file = form.get("file");
      if (file instanceof File && file.size > 280000) throw new InvalidForm("Fișierul este prea mare pentru un singur import.");
      if (file instanceof File && file.size && field("csv")) throw new InvalidForm("Alege o singură sursă de conținut pentru import.");
      const csv = file instanceof File && file.size ? await file.text() : required("csv");
      if (csv.length > 70000) throw new InvalidForm("Un lot acceptă maximum 70.000 de caractere CSV.");
      const result = await api.post("/v1/staff/supplier-sources/{id}/imports", { params: { id: target ? id() : id("source") }, body: { csv } });
      return {
        "Import": result.id, "Noi": String(result.counts.new), "Modificate": String(result.counts.changed),
        "Identice": String(result.counts.unchanged), "Lipsă": String(result.counts.missing), "Invalide": String(result.counts.invalid),
      };
    }
    case "reviewImport":
      await api.post("/v1/staff/imports/{id}/review", { params: { id: id() } });
      break;
    case "estimateCreate":
    case "estimateEdit": {
      const values={ scope:required("scope"),currency:choice("currency",currencies),netMinor:hundredths("amount"),
        vatBasisPoints:Number(hundredths("vat")),taxReference:required("taxReference") };
      if (operation==="estimateCreate") await api.post("/v1/staff/workshop/estimates",{ body:{ ...values,orderId:id("orderId") } });
      else await api.patch("/v1/staff/workshop/estimates/{id}",{ params:{ id:id() },body:{ ...values,type:"edit",expectedRevision:number("revision") } });
      break;
    }
    case "estimateState": {
      const type=choice("mode",["issue","accept","withdraw"]), expectedRevision=number("revision");
      await api.patch("/v1/staff/workshop/estimates/{id}",{ params:{ id:id() },
        body:type==="accept"?{ type,expectedRevision,reference:required("reference") }:{ type,expectedRevision } });
      break;
    }
    case "workshopTeam":
      await api.post("/v1/staff/workshop/team",{ body:{ locationId:id("locationId"),staffId:id("staffId"),
        active:choice("active",["0","1"])==="1",expectedRevision:field("revision")==="nou"?null:number("revision") } });
      break;
    case "workshopOrderCreate":
      await api.post("/v1/staff/workshop/orders",{ body:{ appointmentId:id("appointmentId"),locationId:id("locationId"),summary:required("summary") } });
      break;
    case "workshopOrderUpdate":
      await api.patch("/v1/staff/workshop/orders/{id}",{ params:{ id:id() },body:{ expectedRevision:number("revision"),summary:required("summary"),
        technicianId:field("technicianId")?id("technicianId"):null,status:choice("status",["open","in_progress","completed","cancelled"]) } });
      break;
    case "recordOrder":
      await api.post("/v1/staff/sales/orders",{ body:{ offerId:id("offerId"),reference:required("reference"),
        customerId:field("customerId")?id("customerId"):undefined } });
      break;
    case "changeOrder":
      await api.patch("/v1/staff/sales/orders/{id}",{ params:{ id:id() },body:{
        expectedRevision:number("revision"),status:choice("status",["fulfilled","cancelled"]),
      } });
      break;
    case "recordReturn":
      await api.post("/v1/staff/sales/returns",{ body:{ orderId:id("orderId"),reason:required("reason") } });
      break;
    case "changeReturn": {
      const status=choice("status",["received","cancelled","closed"]);
      const expectedRevision=number("revision");
      await api.patch("/v1/staff/sales/returns/{id}",{ params:{ id:id() },
        body:status==="closed"?{ status,expectedRevision,resolution:required("resolution") }:{ status,expectedRevision } });
      break;
    }
    case "showroomReferenceCreate": {
      const kind=choice("kind",["oem","manual","certificate","bulletin"]);
      const values={ vehicleVariantId:id("vehicleVariantId"),title:required("title"),evidence:required("evidence") };
      await api.post("/v1/staff/showroom/references",{ body:kind==="oem"
        ?{ ...values,kind,productVariantId:id("productVariantId") }:{ ...values,kind,url:required("url") } });
      return { route:kind==="oem"?"oem":"documente" };
    }
    case "showroomReferenceState":
      await api.patch("/v1/staff/showroom/references/{id}",{ params:{ id:id() },body:{
        expectedRevision:number("revision"),active:choice("active",["0","1"])==="1",
      } });
      return { route:choice("returnRoute",["oem","documente"]) };
    case "reservationSettings":
      await api.patch("/v1/staff/inventory-settings",{ body:{ durationMinutes:number("duration"),expectedRevision:number("revision") } });
      break;
    case "commercialRate":
      await api.post("/v1/staff/pricing/commercial-exchange",{ body:{ side:choice("side",["buy_eur","sell_eur"]),
        effectiveOn:required("effectiveOn"),evidence:required("evidence"),rate:required("rate").replace(",",".") } });
      break;
    case "offerCreate":
    case "offerEdit": {
      const values = { terms:required("terms"),currency:choice("currency",currencies),amountMinor:hundredths("amount"),validUntil:required("validUntil") };
      if (operation==="offerCreate") await api.post("/v1/staff/sales/offers",{ body:{ ...values,enquiryId:id("enquiryId"),listingId:id("listingId") } });
      else await api.patch("/v1/staff/sales/offers/{id}",{ params:{ id:id() },body:{ ...values,type:"edit",expectedRevision:number("revision") } });
      break;
    }
    case "offerState": {
      const type = choice("mode",["issue","accept","withdraw"]);
      const expectedRevision = number("revision");
      await api.patch("/v1/staff/sales/offers/{id}",{ params:{ id:id() },
        body:type==="accept"?{ type,expectedRevision,reference:required("reference") }:{ type,expectedRevision } });
      break;
    }
    case "taskCreate":
      await api.post("/v1/staff/tasks",{ body:{ title:required("title"),detail:field("detail")??null,
        dueOn:field("dueOn")??null,assigneeId:field("assigneeId")?id("assigneeId"):undefined } });
      break;
    case "taskEdit":
      await api.patch("/v1/staff/tasks/{id}",{ params:{ id:id() },body:{ type:"edit",expectedRevision:number("revision"),
        title:required("title"),detail:field("detail")??null,dueOn:field("dueOn")??null,assigneeId:id("assigneeId") } });
      break;
    case "taskState":
      await api.patch("/v1/staff/tasks/{id}",{ params:{ id:id() },body:{ type:"state",expectedRevision:number("revision"),
        status:choice("status",["open","done","cancelled"]) } });
      break;
    case "readNotification":
      await api.patch("/v1/staff/notifications/{id}",{ params:{ id:id() },body:{} });
      break;
    case "roleCreate":
    case "roleEdit": {
      const code=required("code");
      const permissions=form.getAll("permission").map(String);
      if(operation==="roleCreate") await api.post("/v1/staff/roles",{ body:{ code,permissions } });
      else await api.patch("/v1/staff/roles/{code}",{ params:{ code },body:{ permissions,expectedRevision:number("revision") } });
      break;
    }
    case "roleAssign":
      await api.patch("/v1/staff/directory/{id}/role",{ params:{ id:id() },body:{
        code:required("code"),expectedRevision:number("revision"),enabled:choice("active",["0","1"])==="1",
      } });
      break;
    case "stockComparison": {
      const items=required("rows").split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
        const match=/^(\d{8,14})\s*,\s*(\d{1,10})$/.exec(line);
        if (!match) throw new InvalidForm("Folosește câte un rând GTIN,cantitate, fără antet.");
        return { gtin:match[1],quantity:Number(match[2]) };
      });
      const result=await api.post("/v1/staff/inventory/{locationId}/reconciliation",{ params:{ locationId:id() },body:{
        capturedAt:required("capturedAt"),reference:required("reference"),externalWarehouse:required("externalWarehouse"),items,
      } });
      return { run:result.id };
    }
    case "staffProfile":
      await api.patch("/v1/staff/directory/{id}",{ params:{ id:id() },body:{ name:required("name"),expectedRevision:number("revision") } });
      break;
    case "showroomListing":
      await api.patch("/v1/staff/showroom/listings/{id}",{ params:{ id:id() },body:{ saleMode:choice("saleMode",saleModes),expectedRevision:number("revision") } });
      break;
    case "resolveImport":
      await api.patch("/v1/staff/imports/{id}/application", { params: { id: id() }, body: {
        expectedRevision: number("revision"), row: number("row"), variantId: field("decision") === "skip" ? null : id("variantId"), reason: required("reason"),
      } });
      break;
    case "applyImport":
      await api.post("/v1/staff/imports/{id}/application", { params: { id: id() }, body: { expectedRevision: number("revision") } });
      break;
    case "cost":
    case "tax": {
      const revision = { currency: choice("currency",currencies), reference: required("reference"),
        expectedId: field("expectedId") === "nou" ? null : id("expectedId") };
      if (operation === "cost") await api.post("/v1/staff/pricing/variants/{id}/costs", { params: { id: id() }, body: { ...revision, amountMinor: hundredths("amount") } });
      else await api.post("/v1/staff/pricing/variants/{id}/tax", { params: { id: id() }, body: {
        ...revision, vatBasisPoints: Number(hundredths("vat")), priceBasis: choice("priceBasis", ["net","gross"]),
      } });
      return { currency: revision.currency };
    }
    case "reserveStock":
      await api.post("/v1/staff/inventory/{locationId}/reservations", { params: { locationId: id() }, body: {
        id: id("requestId"), variantId: id("variantId"), quantity: number("quantity"),
        durationMinutes: number("duration"), reference: required("reference"),
        workshopOrderId:field("workshopOrderId")?id("workshopOrderId"):undefined,
      } });
      break;
    case "settleStock":
      await api.patch("/v1/staff/inventory/{locationId}/reservations/{id}", { params: { locationId: id(), id: id("reservationId") },
        body: { action: choice("settlement",["release","consume"]) } });
      break;
    case "exchange":
      await api.post("/v1/staff/pricing/exchange-rates", { body: {
        baseCurrency: choice("baseCurrency", currencies), quoteCurrency: choice("quoteCurrency", currencies),
        rate: required("rate").replace(",", "."), effectiveDate: required("effectiveDate"), source: required("source"),
      } });
      break;
    case "pricingRule": {
      const type = choice("type", ["markup", "gross_margin"]);
      await api.post("/v1/staff/pricing/rules", { body: { type, code: required("code"), basisPoints: field("percent") ? Number(hundredths("percent")) : number("basisPoints") } });
      break;
    }
    case "price": {
      const currency = choice("currency", currencies);
      const expectedPriceId = field("expectedPriceId") === "nou" ? null : id("expectedPriceId");
      await api.post("/v1/staff/pricing/variants/{id}/history", { params: { id: id() }, body: {
        currency, expectedPriceId, amountMinor: hundredths("amount"),
        compareAtMinor: field("compareAt") ? hundredths("compareAt") : undefined,
      } });
      return { currency };
    }
    case "stock":
      await api.post("/v1/staff/inventory/{locationId}/movements", { params: { locationId: id() }, body: { variantId: id("variantId"), delta: number("delta"), reason: required("reason") } });
      break;
    case "compatibility":
      await api.post("/v1/staff/compatibility", { body: { vehicleVariantId: id("vehicleVariantId"), productVariantId: id("productVariantId"), verdict: choice("verdict", verdicts), evidence: required("evidence") } });
      break;
    case "warehouse": {
      const location = await api.post("/v1/staff/locations", { body: { name: required("name"), capabilities: ["warehouse"] } });
      return { location: location.id };
    }
    case "location":
    case "editLocation": {
      const values = {
        name: required("name"), address: field("address") ?? null,
        capabilities: locationCapabilities.filter(entry => form.getAll("capabilities").includes(entry)),
        serviceBookingEnabled: form.get("locationDirectory") === "1" ? form.has("serviceBookingEnabled") : undefined,
      };
      if (!values.capabilities.length) throw new InvalidForm("Alege cel puțin o funcție pentru locație.");
      if (operation === "editLocation") {
        await api.patch("/v1/staff/locations/{id}", {
          params: { id: id() }, body: { ...values, active: form.has("active"), revision: number("revision") },
        });
        break;
      }
      const location = await api.post("/v1/staff/locations", { body: values });
      return form.get("returnInventory") === "1" ? { location: location.id } : undefined;
    }
  }
}

const fieldNames: Record<string, string> = {
  name: "nume", slug: "identificator URL", email: "e-mail", phone: "telefon", confirmedDate: "data confirmată",
  note: "notă", staffId: "operator", manufacturerId: "producător", model: "model", universe: "univers",
  code: "cod", label: "denumire", modelYear: "an model", specifications: "specificații", saleMode: "mod comercial",
  parentId: "categorie părinte", categoryId: "categorie", description: "descriere", sku: "SKU", attributes: "atribute",
  csv: "conținut CSV", currency: "monedă", amountMinor: "sumă", baseCurrency: "monedă de bază",
  quoteCurrency: "monedă cotată", rate: "curs", effectiveDate: "data intrării în vigoare", source: "sursă",
  basisPoints: "puncte de bază", delta: "cantitate", reason: "motiv", capabilities: "funcții", address: "adresă",
  brandId: "marcă", storefront: "filtre de magazin", size: "mărime", colour: "culoare", compareAtMinor: "preț de referință",
  vehicleVariantId: "variantă vehicul", productVariantId: "variantă produs", verdict: "verdict", evidence: "dovadă",
};

export async function runCommand(operation: Operation, target: string | undefined, _previous: MutationResult, form: FormData): Promise<MutationResult> {
  const { api, principal } = await requireSession();
  if (!Object.hasOwn(grants, operation) || !hasAllPermissions(principal, grants[operation])) return { message: "Nu ai permisiunea pentru această acțiune." };
  let references;
  try {
    references = await perform(api, operation, target, form);
  } catch (error) {
    if (error instanceof InvalidForm) return { message: error.message };
    if (error instanceof ApiError) {
      if (error.status === 409 && (operation === "assign" || operation === "confirm")) {
        revalidatePath("/operatiuni/[[...slug]]", "page");
        return { message: "Cererea a fost modificată între timp. Verifică versiunea actualizată și retrimite după ce ai revizuit datele." };
      }
      if (error.status === 409 && operation === "editLocation") return { message: "Locația a fost modificată între timp. Redeschide formularul și verifică datele înainte de a salva." };
      if (error.status === 409 && operation === "price") return { message: "Prețul pentru această monedă s-a schimbat între timp. Reîncarcă formularul și verifică ultima înregistrare înainte de a salva." };
      if (error.status === 409 && operation === "renameSupplier") return { message: "Furnizorul a fost modificat între timp. Reîncarcă fișa și verifică datele înainte de a salva." };
      if (error.status === 409 && operation === "supplier") return { message: "Codul de furnizor este deja folosit. Alege un cod distinct." };
      if (error.status === 409 && operation === "renameBrand") return { message: "Marca a fost modificată între timp. Închide sertarul și reîncarcă pagina înainte de a încerca din nou." };
      if (error.status === 409 && operation === "renameCategory") return { message: "Categoria a fost modificată între timp. Închide sertarul și reîncarcă pagina înainte de a încerca din nou." };
      if (error.status === 409 && operation === "category") return { message: "Categoria nu a putut fi creată. Verifică numele și categoria părinte." };
      if (error.status === 409 && (operation === "editProduct" || operation === "variantOptions")) return { message: "Produsul a fost modificat între timp. Reîncarcă fișa și verifică datele înainte de salvare." };
      if (error.status === 403) return { message: "API-ul a refuzat accesul pentru această acțiune." };
      if (error.status === 404) return { message: "API-ul nu a găsit înregistrarea indicată." };
      if (error.status === 409) return { message: "Conflict cu o înregistrare sau cu starea curentă. Verifică datele înainte de a retrimite." };
      if (error.status === 400) {
        const fields = new Set(error.validation.flatMap((issue) => {
          const key = issue.match(/^([a-zA-Z][a-zA-Z0-9]*)(?:[.:])/u)?.[1];
          return key && Object.hasOwn(fieldNames, key) ? [fieldNames[key]] : [];
        }));
        const detail = fields.size ? " Verifică: " + [...fields].join(", ") + "." : " Verifică valorile și formatul câmpurilor.";
        return { message: "API-ul a respins datele." + detail + (error.requestId ? " Referință " + error.requestId + "." : "") };
      }
    }
    return { message: "Rezultatul nu a putut fi confirmat. Reîncarcă înregistrarea înainte de a retrimite." };
  }
  revalidatePath("/operatiuni/[[...slug]]", "page");
  const product = reference(references?.produs);
  if ((operation === "product" || operation === "editProduct" || operation === "variantOptions") && product) {
    redirect("/operatiuni/produse/" + product + (operation === "product" ? "?salvat=nou" : operation === "variantOptions" ? "?tab=sku&salvat=editat" : "?salvat=editat"));
  }
  const category = reference(operation === "renameCategory" ? target : references?.category);
  if (category && (operation === "category" || operation === "renameCategory")) {
    redirect("/operatiuni/categorii?categoryId=" + category + (form.get("categoryView") === "produse" ? "&view=produse" : "") + "&salvat=1");
  }
  const brand = reference(operation === "renameBrand" ? target : references?.brand);
  if (brand && (operation === "productBrand" || operation === "renameBrand")) {
    const view = form.get("brandView");
    const pane = typeof view === "string" && ["categorii", "furnizori", "informatii"].includes(view) ? "&view=" + view : "";
    redirect("/operatiuni/marci-produse?brandId=" + brand + pane + "&salvat=1");
  }
  const supplier = reference(operation === "renameSupplier" ? target : references?.supplier);
  if (supplier && (operation === "supplier" || operation === "renameSupplier")) {
    const view = form.get("supplierView");
    const pane = typeof view === "string" && ["surse", "catalog", "mapari", "comercial", "sincronizari", "documente"].includes(view)
      ? "&view=" + view : "";
    redirect("/operatiuni/furnizori?supplierId=" + supplier + pane + "&salvat=1");
  }
  const listRoutes: Partial<Record<Operation, string>> = {
    compatibility: "compatibilitate",reservationSettings:"configurare",commercialRate:"curs-valutar?tab=comercial",estimateCreate:"devize",estimateEdit:"devize",estimateState:"devize",workshopTeam:"echipa",workshopOrderCreate:"ordine",workshopOrderUpdate:"ordine",
    recordOrder:"comenzi",changeOrder:"comenzi",recordReturn:"retururi",changeReturn:"retururi",
    offerCreate:"oferte",offerEdit:"oferte",offerState:"oferte",taskCreate:"sarcini",taskEdit:"sarcini",taskState:"sarcini",
    readNotification:"notificari",staffProfile:"utilizatori",showroomListing:"listari",
    roleCreate:"roluri",roleEdit:"roluri",roleAssign:"utilizatori",
    exchange: "curs-valutar", pricingRule: "preturi?tab=reguli",
  };
  if (operation==="stockComparison") redirect("/operatiuni/integrari?view=reconciliere&location="+target+"&run="+references!.run);
  if (operation==="showroomReferenceCreate"||operation==="showroomReferenceState")
    redirect("/operatiuni/"+references!.route+"?salvat=1");
  const destination = listRoutes[operation];
  if (destination) redirect("/operatiuni/" + destination + (destination.includes("?") ? "&" : "?") + "salvat=1");
  if (operation === "stageImport" && reference(references?.Import)) {
    const back = form.get("returnSupplier");
    const supplier = typeof back === "string" ? reference(back) : undefined;
    if (supplier && !hasAllPermissions(principal, ["imports.read", "pricing.cost.read"])) {
      redirect("/operatiuni/furnizori?supplierId=" + supplier + "&view=surse&lotSalvat=1");
    }
    redirect("/operatiuni/importuri/" + references!.Import + "?salvat=1" + (supplier ? "&returnSupplier=" + supplier : ""));
  }
  if (operation === "reviewImport" || operation === "resolveImport" || operation === "applyImport") {
    const back = form.get("returnSupplier");
    const supplier = typeof back === "string" ? reference(back) : undefined;
    redirect("/operatiuni/importuri/" + target + "?salvat=1" + (supplier ? "&returnSupplier=" + supplier : ""));
  }
  if (operation === "editLocation" || (operation === "location" && form.get("locationDirectory") === "1")) {
    const query = new URLSearchParams({ salvat: "1" });
    for (const field of ["q", "offset", "limit"]) {
      const value = form.get(field);
      if (typeof value === "string" && value) query.set(field, value.slice(0, 120));
    }
    redirect("/operatiuni/locatii?" + query);
  }
  if (operation === "location" && reference(references?.location)) {
    redirect("/operatiuni/stocuri?view=locatii&location=" + references!.location + "&locatie=salvata");
  }
  if (operation === "warehouse" && reference(references?.location)) redirect("/operatiuni/stocuri?location=" + references!.location + "&salvat=1");
  if (operation === "stock") redirect("/operatiuni/miscari?location=" + target + "&salvat=1");
  if (operation === "reserveStock" || operation === "settleStock") {
    const order=form.get("workshopOrderId");
    const workshopOrderId=typeof order==="string"?reference(order):undefined;
    redirect("/operatiuni/stocuri?view=rezervari&location=" + target + "&rezervare=salvata"+(workshopOrderId?"&workshopOrderId="+workshopOrderId:""));
  }
  if (operation === "price" || operation === "cost" || operation === "tax") redirect("/operatiuni/preturi?" + new URLSearchParams({
    variant: target!, currency: references!.currency, salvat: "1",
  }));
  return { message: "Operațiune salvată.", references };
}
