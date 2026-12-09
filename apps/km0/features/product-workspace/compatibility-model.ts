import type { FitmentSettings } from "./compatibility-actions";

export const modes: Record<FitmentSettings["mode"], { title: string; description: string }> = {
  not_applicable: { title: "Nu se aplică", description: "Produsul nu necesită potrivirea cu un vehicul." },
  universal: { title: "Universală", description: "Utilizare pe mai multe vehicule, în limitele condițiilor tehnice." },
  vehicle_specific: { title: "Specifică vehiculului", description: "Potrivirea se stabilește prin reguli pentru modele, ani și variante canonice." },
};
