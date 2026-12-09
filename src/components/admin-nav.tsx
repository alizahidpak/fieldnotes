"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";

const ADMIN_LINKS = [
  { href: "/admin/content", label: "Content" },
  { href: "/admin/preview", label: "View-as preview" },
  { href: "/admin/subscribers", label: "Subscribers" },
  { href: "/admin/webhooks", label: "Webhooks" },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-border bg-card/60 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-6 py-2">
        {ADMIN_LINKS.map((link) => {
          const active =
            pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`relative rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
                active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="admin-nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-md bg-accent"
                />
              ) : null}
              <span className="relative z-10">{link.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
