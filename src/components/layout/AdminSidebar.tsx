import { WorkspaceNav } from "./WorkspaceNav";
import { ADMIN_NAV_ITEMS, ADMIN_ASSISTANT_NAV_ITEMS, ROLES } from "@/lib/constants";

export function AdminSidebar({ role }: { role: string }) {
  return <WorkspaceNav items={role === ROLES.ADMIN_ASSISTANT ? ADMIN_ASSISTANT_NAV_ITEMS : ADMIN_NAV_ITEMS} />;
}
