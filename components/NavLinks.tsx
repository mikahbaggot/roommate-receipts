"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/roommates", label: "Roommates" },
  { href: "/bills", label: "Monthly Bills" },
  { href: "/purchases", label: "Household Purchases" },
  { href: "/inventory", label: "Inventory" },
];

export default function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="-mx-1 flex flex-wrap gap-1.5 pb-3 text-sm">
      {links.map((link) => {
        const active =
          link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 font-semibold transition-colors ${
              active
                ? "bg-berry-700 text-white shadow-sm"
                : "text-berry-700 hover:bg-berry-50"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
