export function localWorkshopIntake() {
  const apiBase = process.env.ESTBIKE_API_BASE_URL;
  const locationId = process.env.ESTBIKE_DEMO_WORKSHOP_ID;
  if (process.env.NODE_ENV !== "development" || process.env.ESTBIKE_DEMO_WORKSHOP_INTAKE !== "true"
    || apiBase !== "http://127.0.0.1:3003" || !locationId
    || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(locationId)) return;
  return { apiBase, locationId };
}
