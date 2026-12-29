import { notFound } from "next/navigation";
import { ApiError } from "../../../../../packages/api-client";
import "../experience-preview.css";
import "../../../../web/app/adventure-hub/hub.css";
import "../../../../web/components/editorial/preview-fonts.css";
import { AdventureDetail } from "../../../../web/components/adventure/hub";
import { requireSession } from "../../../lib/session";

export const dynamic = "force-dynamic";
export default async function ExperiencePreview({ params }: { params: Promise<{ id: string }> }) {
  const { api } = await requireSession();
  const { id } = await params;
  const item = await api.get("/v1/staff/adventure/experiences/{id}/preview", { params: { id } }).catch((error) => {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) notFound();
    throw error;
  });
  return (
    <div inert>
      <AdventureDetail item={item} />
    </div>
  );
}
