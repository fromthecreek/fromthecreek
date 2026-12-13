"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/games", label: "Games", icon: "⚽" },
  { href: "/skills", label: "Skills", icon: "📈" },
  { href: "/videos", label: "Clips", icon: "🎬" },
  { href: "/practice", label: "Practice", icon: "📋" },
];

export function Nav() {
  const path = usePathname();
  if (path.startsWith("/kid")) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-pitch-200/80 bg-white/90 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
      <ul className="mx-auto flex max-w-lg items-stretch justify-between gap-1 py-2">
        {LINKS.map((l) => {
          const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
          return (
            <li key={l.href} className="flex-1">
              <Link
                href={l.href}
                className={`flex min-h-12 flex-col items-center justify-center rounded-2xl px-1 text-[11px] font-bold ${
                  active ? "bg-pitch-100 text-pitch-800" : "text-ink-700/70"
                }`}
              >
                <span className="text-lg leading-none" aria-hidden>
                  {l.icon}
                </span>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
