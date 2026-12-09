export const grants = {
  assign: ["sales.enquiries.assign"],
  confirm: ["workshop.appointments.manage", "locations.all"],
  customer: ["customers.manage"],
  manufacturer: ["manufacturers.manage"],
  publishManufacturer: ["manufacturers.manage"],
  vehicle: ["vehicles.manage"],
  vehicleVariant: ["vehicles.manage"],
  publishVehicle: ["vehicles.publish"],
  renameCategory: ["products.manage"],
  renameBrand: ["products.manage"],
  renameSupplier: ["suppliers.manage"],
  category: ["products.manage"],
  product: ["products.manage"],
  productBrand: ["products.manage"],
  variantOptions: ["products.manage"],
  editProduct: ["products.manage"],
  sku: ["products.manage"],
  publishProduct: ["products.publish"],
  supplier: ["suppliers.manage"],
  stageImport: ["imports.create"],
  reviewImport: ["imports.review"],
  exchange: ["pricing.manage"],
  price: ["pricing.manage"],
  pricingRule: ["pricing.manage"],
  stock: ["inventory.adjust"],
  compatibility: ["compatibility.review"],
  warehouse: ["locations.manage", "locations.all"],
  location: ["locations.manage", "locations.all"],
} as const;

export type Operation = keyof typeof grants;

export const universes = ["moto", "velo", "atv-ssv", "snow", "marine"] as const;
export const saleModes = ["quote_required", "direct_purchase", "availability_confirmation", "enquiry_only"] as const;
export const currencies = ["EUR", "RON"] as const;
export const verdicts = ["compatible", "incompatible", "unknown"] as const;
export const locationCapabilities = ["showroom", "retail", "workshop", "warehouse", "collection"] as const;
