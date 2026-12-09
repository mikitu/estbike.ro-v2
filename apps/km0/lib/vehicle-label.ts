export function vehiclePresentation(label: string) {
  // The current canonical selector returns manufacturer, model, variant, code and year in this order.
  const parts = label.split(" · ");
  if (parts.length < 5 || !/^\d{4}$/.test(parts.at(-1) ?? "")) return { title: label };
  const [manufacturer, model] = parts;
  const year = parts.at(-1)!;
  const code = parts.at(-2)!;
  const variant = parts.slice(2, -2).join(" · ");
  return { title: manufacturer + " " + model, subtitle: [variant, year].filter(Boolean).join(" · "), code };
}
