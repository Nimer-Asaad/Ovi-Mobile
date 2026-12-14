import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"a"> & { href: string };

/** Use document navigation for the protected catalog. Client transitions
 * can leave the first filter or page change unapplied in this layout. */
export function CatalogLink({ href, ...props }: Props) {
  if (href === "/rep" || href.startsWith("/rep/products")) {
    return <a href={href} {...props} />;
  }
  return <Link href={href} {...props} />;
}
