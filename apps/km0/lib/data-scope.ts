export const dataScopes = { all: "Toate", demo: "Demo", operational: "Reale" } as const;
export const demoChoices = { true: dataScopes.demo, false: dataScopes.operational } as const;

export function demoValue(value?: string): "true" | "false" | undefined {
  return value === "true" || value === "false" ? value : undefined;
}
