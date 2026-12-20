import { requireRole } from "@/lib/auth/guards";
import { ROLES } from "@/lib/constants";
import { VisitLog } from "@/components/reps/VisitLog";
export default async function Visits({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  await requireRole([ROLES.ADMIN]);
  const { id } = await params;
  return (
    <VisitLog
      repId={id}
      page={Math.min(100000, Math.max(1, parseInt((await searchParams).p || "") || 1))}
      path={"/admin/reps/" + id + "/visits"}
    />
  );
}
