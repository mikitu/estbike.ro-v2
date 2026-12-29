import type { PublicAdventureRecord } from "../../../../packages/api-client/adventure";
import { colineRelief, type ReliefRegion } from "./map-geography";
import apuseni from "./apuseni-gravel-planning-line.json";
import retezat from "./retezat-cort-planning-line.json";
import ohaba from "./ohaba-planning-line.json";
import bunesti from "./bunesti-crit-planning-line.json";
import tarnave from "./tarnave-planning-line.json";

// Editorial overlays only. Never turn these into route geometry, GPX or metrics.
// Source and discontinuities in docs/design/adventure-experience/itinerary.md.
const plans = new Map<string, {
  slug: string; stops: string[]; meters: number; segments: number[][][];
  relief: ReliefRegion; note: string;
}>([
  ["3b2cc91c-63e7-5c8c-8e84-e3c0fa8e88ea", {
    slug: "tura-cu-cortul-retezat", stops: ["Râu de Mori", "Sânpetru", "Sibișel"],
    meters: 11520, segments: [retezat],
    relief: {
      bounds: { west: 22.535, south: 45.345, east: 23.225, north: 45.705 },
      showContext: true, maxScale: 65, image: "/assets/adventure/maps/retezat-cort-relief.webp",
    },
    note: "Dus și întors pe același drum. Linia se oprește la ramificația de pe DJ 686E. Confirmă accesul în camping.",
  }],
  ["6b389d3e-2213-5499-8803-c76a57d231b5", {
    slug: "bikepacking-prin-transilvania", stops: ["Bunești", "Criț", "Cloașterf", "Saschiz"],
    meters: 16800, segments: [bunesti, tarnave.slice().reverse()], relief: { ...colineRelief, maxScale: 65 },
    note: "Dus și întors pe același drum. Legătura din Criț lipsește de pe hartă. Verifică vadul și accesul pe potecă înainte de plecare.",
  }],
]);

// The return rejoins DJ 686 at node 417179639. Both simplified lines retain this node.
const junction = retezat.findIndex(([x,y]) => x === ohaba.at(-1)?.[0] && y === ohaba.at(-1)?.[1]);
const returnStops = ["Sibișel", "Ohaba-Sibișel", "Valea Dâljii", "Râu de Mori"];

export function experiencePlanning(item: PublicAdventureRecord, selectedDay?: number) {
  const plan = plans.get(item.id);
  const days = item.details.itinerary;
  if (item.id === "02a42559-b532-5fce-867a-1f2308960f28" && item.slug === "o-zi-de-gravel-in-apuseni" &&
      item.kind === "experience" && item.editorialConcept && !item.isDemo && item.universes.includes("velo") &&
      Array.isArray(item.details.points) && item.details.points.length === 3 &&
      [apuseni[0][0], apuseni[0][128], apuseni[0][199]].every((pair, index) => {
        const point = (item.details.points as { position?: { latitude: number; longitude: number } }[])[index]?.position;
        return pair && point && Math.abs(point.latitude - pair[1]) < 1e-6 && Math.abs(point.longitude - pair[0]) < 1e-6;
      }) &&
      Array.isArray(days) && days.length === 1 && days[0].distanceMeters === 28379 &&
      days[0].start === "Gârda de Sus" && days[0].finish === days[0].start &&
      days[0].stages?.length === 3 && ["Gârda de Sus – DF Vulturul", "DF Vulturul – drumul spre Călineasa",
        "Drumul spre Călineasa – Gârda de Sus"].every((title, i) =>
          days[0].stages[i].title === title && !days[0].stages[i].routeId)) {
    const relief: ReliefRegion = {
      bounds: { west: 22.595, south: 46.343, east: 23.075, north: 46.625 },
      image: "/assets/adventure/maps/albac-relief.webp", maxScale: 52, showContext: true,
      directionIndices: [39, 88, 166, 249, 308],
    };
    return { coordinates: apuseni[0], segments: apuseni, relief, pointsOnly: true,
      note: "Circuit în sens orar din Gârda de Sus. Urci pe Valea Vulturului și cobori prin Cheile Ordâncușei. Acces neconfirmat la bariera de pe drumul forestier." };
  }
  if (!plan || item.slug !== plan.slug || item.kind !== "experience" || !item.editorialConcept ||
      item.isDemo || !item.universes.includes("velo") || item.linkedRouteIds?.length ||
      !Array.isArray(days) || days.length !== 2) return;
  const circuit = item.slug === "tura-cu-cortul-retezat" && days[1]?.distanceMeters === 14481;
  // Keep the previous approved out-and-back version until the circuit is imported.
  for (const [index, day] of days.entries()) {
    const stops = circuit && index ? returnStops : index ? plan.stops.slice().reverse() : plan.stops;
    if (day.start !== stops[0] || day.finish !== stops.at(-1) || day.distanceMeters !== (circuit && index ? 14481 : plan.meters) ||
        day.stages?.length !== stops.length - 1 || stops.slice(1).some((to, i) =>
          day.stages[i].title !== `${stops[i]} – ${to}` || day.stages[i].routeId)) return;
  }
  if (circuit) {
    if (junction < 1) return;
    const coordinates = selectedDay === 1 ? retezat : selectedDay === 2
      ? ohaba.concat(retezat.slice(0, junction).reverse())
      : retezat.concat(ohaba.slice(1));
    const places: ReliefRegion["places"] = [
      { title: "Sânpetru", point: [22.910271, 45.55213] },
      { title: "Ohaba-Sibișel", point: [22.904539, 45.495359] },
      { title: "Valea Dâljii", point: [22.884854, 45.51521] },
    ];
    return {
      coordinates, segments: [coordinates], circuit: true,
      relief: { ...plan.relief, places: selectedDay === 1 ? places.slice(0,1) : selectedDay === 2 ? places.slice(1) : places },
      note: selectedDay === 1 ? "Ziua 1 · Râu de Mori – Sânpetru – Sibișel."
        : selectedDay === 2 ? "Ziua 2 · Sibișel – Ohaba-Sibișel – Valea Dâljii – Râu de Mori."
        : "Dus prin Sânpetru, retur prin Ohaba-Sibișel și Valea Dâljii. Ultimii 4,17 km sunt comuni. Verifică accesul înainte de plecare.",
    };
  }
  return { coordinates: plan.segments[0], segments: plan.segments, relief: plan.relief, note: plan.note };
}
