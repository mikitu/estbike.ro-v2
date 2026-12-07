import type { Metadata } from "next";
import "./garage.css";

export const metadata: Metadata = {
  title: "My Garage",
  description: "Vehiculele, programările service, istoricul și alertele tale de mentenanță în My Garage.",
  robots: { index: false, follow: false },
};
export default function GarageLayout({ children }: { children: React.ReactNode }) { return children; }
