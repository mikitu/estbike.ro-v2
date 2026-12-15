export function importStatus(batch: { appliedAt?: string | null; status: "staged" | "reviewed" }) {
  if (batch.appliedAt) return "Aplicat";
  return batch.status === "reviewed" ? "Revizuit" : "De revizuit";
}
