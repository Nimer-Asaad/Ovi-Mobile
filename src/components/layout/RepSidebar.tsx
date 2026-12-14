import { WorkspaceNav } from "./WorkspaceNav";
import { REP_NAV_ITEMS } from "@/lib/constants";

export function RepSidebar() {
  return <WorkspaceNav items={REP_NAV_ITEMS} />;
}
