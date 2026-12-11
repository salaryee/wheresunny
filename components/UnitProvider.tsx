"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Unit } from "@/lib/types";
import { getGeo } from "@/lib/geo-client";

type UnitCtx = { unit: Unit; setUnit: (u: Unit) => void };

const Ctx = createContext<UnitCtx>({ unit: "c", setUnit: () => {} });

export function UnitProvider({ children }: { children: React.ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("c");

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("ws-unit");
    } catch {
      /* private mode */
    }
    // an explicit tap always wins
    if (saved === "f" || saved === "c") {
      setUnitState(saved);
      return;
    }
    // first visit: the reader's country decides (°F for the US and its territories)
    let live = true;
    getGeo().then((d) => {
      if (live && (d.unit === "f" || d.unit === "c")) setUnitState(d.unit);
    });
    return () => {
      live = false;
    };
  }, []);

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
