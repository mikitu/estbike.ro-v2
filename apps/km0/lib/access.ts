export type Principal = { id: string; name: string; email: string; permissions: readonly string[]; roles?: readonly string[] };

export function hasAllPermissions(principal: Principal, permissions: readonly string[]) {
  return permissions.every((permission) => principal.permissions.includes(permission));
}

export function applicationMode(env: Record<string, string | undefined>) {
  if (env.KM0_MODE === "email") return "email";
  if (env.NODE_ENV === "production") return "disabled";
  if (env.KM0_MODE === "demo" || env.KM0_MODE === "local-api") return env.KM0_MODE;
  return "disabled";
}
