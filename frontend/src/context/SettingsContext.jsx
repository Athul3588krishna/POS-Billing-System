import { createContext, useContext } from "react";
import { DEFAULT_SETTINGS } from "../utils/reports";

export const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  setSettings: () => {}
});

export const useSettings = () => useContext(SettingsContext);
