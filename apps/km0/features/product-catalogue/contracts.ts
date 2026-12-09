import type { operations } from "../../../../packages/contracts/api";

export type Filters = NonNullable<operations["catalogueProducts"]["parameters"]["query"]>;
export type ProductRowData = operations["catalogueProducts"]["responses"][200]["content"]["application/json"]["items"][number];
export type VariantRowData = operations["catalogueVariants"]["responses"][200]["content"]["application/json"]["items"][number];
export type CatalogueMetrics = operations["catalogueSummary"]["responses"][200]["content"]["application/json"];
export type BulkInput = operations["catalogueBulkPreview"]["requestBody"]["content"]["application/json"];
export type ExportInput = operations["catalogueExport"]["requestBody"]["content"]["application/json"];
export type SavedPreferences = operations["catalogueViews"]["responses"][200]["content"]["application/json"];
export type Preferences = SavedPreferences["configuration"];
