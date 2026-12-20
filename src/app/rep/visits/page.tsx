import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";
import { VisitLog } from "@/components/reps/VisitLog";
export default async function Visits({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { repId } = await requireEffectiveRepresentative();
  return (
    <VisitLog
      repId={repId}
      page={Math.min(100000, Math.max(1, parseInt((await searchParams).p || "") || 1))}
      path="/rep/visits"
    />
  );
}
