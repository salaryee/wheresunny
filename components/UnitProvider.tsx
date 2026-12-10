"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Unit } from "@/lib/types";

type UnitCtx = { unit: Unit; setUnit: (u: Unit) => void };

const Ctx = createContext<UnitCtx>({ unit: "c", setUnit: () => {} });

export function UnitProvider({ children }: { children: React.ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("c");

  useEffect(() => {
    try {
      if (localStorage.getItem("ws-unit") === "f") setUnitState("f");
    } catch {
      /* private mode */
    }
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
