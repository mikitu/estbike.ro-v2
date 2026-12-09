import type { RefObject } from "react";
import { Selector } from "./fields";
import { universes, type Directory, type Product, type Workspace } from "./types";
import { VariantDialog } from "./variant-dialog";

export function ProductIdentityEditor({ product, data, brands, categories, form, dirty, pending, error, changed, save, close }: {
  product: Product;
  data: Workspace;
  brands: Directory[];
  categories: Directory[];
  form: RefObject<HTMLFormElement | null>;
  dirty: boolean;
  pending: boolean;
  error?: string;
  changed: () => void;
  save: () => void;
  close: () => void;
}) {
  return <VariantDialog title="Editează informațiile" close={close}>
    <form
      ref={form}
      className="pim-grid"
      onChange={changed}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label className="pim-wide">
        Denumire produs
        <input required maxLength={120} name="name" defaultValue={product.name} />
      </label>
      <Selector label="Marcă" name="brandId" items={brands} initial={product.brandId} />
      <Selector
        label="Categorie"
        required
        name="categoryId"
        items={categories}
        initial={product.categoryId}
      />
      <label>
        Cod produs
        <input name="sku" defaultValue={product.sku ?? ""} maxLength={100} />
      </label>
      <label>
        Cod producător (MPN)
        <input name="mpn" defaultValue={data.manufacturerPartNumber} maxLength={120} />
      </label>
      <label>
        Subcategorie
        <input name="subcategory" defaultValue={data.subcategory} maxLength={120} />
      </label>
      <fieldset className="pim-wide">
        <legend>Universuri</legend>
        {Object.entries(universes).map(([k, v]) => (
          <label className="pim-check" key={k}>
            <input
              type="checkbox"
              name="universe"
              value={k}
              defaultChecked={product.storefront.universeIds.some((id) => id === k)}
            />
            {v}
          </label>
        ))}
      </fieldset>
      {(
        [
          ["Tipuri de produs", "types", product.storefront.productTypes],
          ["Materiale", "materials", product.storefront.materials],
          ["Stil de riding", "styles", product.storefront.ridingStyles],
        ] as const
      ).map(([l, k, v]) => (
        <label key={k}>
          {l}
          <input name={k} defaultValue={v.join(", ")} />
        </label>
      ))}
      <label className="pim-wide">
        Descriere scurtă
        <textarea name="shortDescription" defaultValue={data.shortDescription} maxLength={1000} />
      </label>
      <label className="pim-wide">
        Descriere comercială
        <textarea rows={6} name="description" defaultValue={product.description ?? ""} maxLength={4000} />
      </label>
      {error && <p role="alert" className="pim-save-feedback pim-wide" data-kind="error">{error}</p>}
      <footer className="pim-wide command-identity-actions">
        <button type="button" disabled={pending} onClick={close}>Anulează</button>
        <button type="submit" className="pim-primary" disabled={!dirty || pending}>{pending ? "Se salvează…" : "Salvează modificările"}</button>
      </footer>
    </form>
  </VariantDialog>;
}
