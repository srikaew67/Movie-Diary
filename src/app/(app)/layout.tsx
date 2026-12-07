import type { ReactNode } from "react";

import { NavShell } from "@/components/nav-shell";
import { getNavShellUser } from "@/lib/nav-user";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const navUser = await getNavShellUser();
  return <NavShell initialUser={navUser}>{children}</NavShell>;
}
