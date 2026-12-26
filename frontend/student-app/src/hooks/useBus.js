import { createContext, useContext } from "react";
export const BusContext = createContext(null);

export function useBus() {
  return useContext(BusContext);
}