"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Unit } from "@/lib/types";
import { getGeo } from "@/lib/geo-client";

type UnitCtx = { unit: Unit; setUnit: (u: Unit) => void };

const Ctx = createContext<UnitCtx>({ unit: "c", setUnit: () => {} });

export function UnitProvider({ children }: { children: React.ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("c");
  const pathname = usePathname() ?? "";

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("ws-unit");
    } catch {
      /* private mode */
    }
    // 1. an explicit tap always wins — the reader chose this unit themselves
    if (saved === "f" || saved === "c") {
      setUnitState(saved);
      return;
    }
    // 2. Korean pages are °C unless the reader saved a choice above: a Korean reader
    //    abroad, a VPN exit or a US-based crawler opening /ko/* must see the same °C
    //    the server HTML prints, whatever /api/geo says about the IP.
    if (pathname === "/ko" || pathname.startsWith("/ko/")) {
      setUnitState("c");
      return;
    }
    // 3. English pages, first visit: the reader's country decides (°F for the US and
    //    its territories)
    let live = true;
    getGeo().then((d) => {
      if (live && (d.unit === "f" || d.unit === "c")) setUnitState(d.unit);
    });
    return () => {
      live = false;
    };
  }, [pathname]);

  const setUnit = useCallback((u: Unit) => {
    setUnitState(u);
    try {
      localStorage.setItem("ws-unit", u);
    } catch {
      /* ignore */
    }
  }, []);

  return <Ctx.Provider value={{ unit, setUnit }}>{children}</Ctx.Provider>;
}

export function useUnit() {
  return useContext(Ctx);
}
