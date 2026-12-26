import { reference } from "../../../../lib/presentation";
import { readSession } from "../../../../lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; attachmentId: string }> }) {
  const input = await params;
  const id = reference(input.id);
  const attachmentId = reference(input.attachmentId);
  if (!id || !attachmentId) return new Response(null, { status: 404 });
  const session = await readSession();
  if (!session || !["workshop.appointments.read", "locations.all"].every(grant => session.principal.permissions.includes(grant))) {
    return new Response(null, { status: 404 });
  }
  const file = await session.api.serviceRequestAttachment({ id, attachmentId });
  if (!file.ok) return new Response(null, { status: file.status });
  return new Response(file.body, {
    headers: {
      "Content-Type": file.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Disposition": file.headers.get("Content-Disposition") ?? "attachment",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
