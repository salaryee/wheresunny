"use client";

import { Brand } from "./Brand";
import { LangToggle, UnitToggle } from "./Toggles";
import type { Lang } from "@/lib/types";

/**
 * The same fixed header on every page: the sun logo (a tap goes home) and the
 * °C/°F and EN/KO controls. Sub-page back buttons sit below it, next to the title,
 * so nothing ever pushes the logo out of place.
 */
export function SiteHeader({ lang }: { lang: Lang }) {
  return (
    <header className="sticky top-0 z-30 -mx-5 flex h-14 items-center justify-between gap-[10px] border-b border-line/60 bg-bg/85 px-5 backdrop-blur-md">
      <Brand lang={lang} />
      <div className="flex items-center gap-[10px]">
        <UnitToggle />
        <LangToggle lang={lang} />
      </div>
    </header>
  );
}
