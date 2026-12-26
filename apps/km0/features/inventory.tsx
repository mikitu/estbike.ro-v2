import { Locations } from "./locations";
import { InventoryCentre } from "./inventory-centre";
import { Imports, type RegisterProps } from "./supply";
import { ExchangeRates, Prices } from "./pricing";

export type OperationsSection = "importuri" | "curs-valutar" | "preturi" | "locatii" | "stocuri" | "miscari";

export async function OperationalData(props: RegisterProps & { section: OperationsSection }) {
  const { section } = props;
  switch (section) {
    case "importuri": return Imports(props);
    case "curs-valutar": return ExchangeRates(props);
    case "preturi": return Prices(props);
    case "stocuri":
    case "miscari": return InventoryCentre(props);
  }
  return Locations(props);
}
