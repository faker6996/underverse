"use client";

import * as React from "react";
import type { BorderMode } from "../utils/radius";

export interface ComponentBorderConfig {
  borderMode?: BorderMode;
}

export interface UnderverseUIConfig {
  /** Global default border mode for all components that support it */
  borderMode?: BorderMode;
  /** Default link component used by navigation components such as `Breadcrumb` (e.g. `next/link`). Defaults to `"a"`. */
  linkComponent?: React.ElementType;
  button?: ComponentBorderConfig;
  input?: ComponentBorderConfig;
  combobox?: ComponentBorderConfig;
  datePicker?: ComponentBorderConfig;
  card?: ComponentBorderConfig;
  table?: ComponentBorderConfig;
  popover?: ComponentBorderConfig;
  dropdownMenu?: ComponentBorderConfig;
  modal?: ComponentBorderConfig;
  sheet?: ComponentBorderConfig;
  alert?: ComponentBorderConfig;
  badge?: ComponentBorderConfig;
  toast?: ComponentBorderConfig;
  tooltip?: ComponentBorderConfig;
  tabs?: ComponentBorderConfig;
  pagination?: ComponentBorderConfig;
  checkbox?: ComponentBorderConfig;
  switch?: ComponentBorderConfig;
  slider?: ComponentBorderConfig;
  progress?: ComponentBorderConfig;
  upload?: ComponentBorderConfig;
  calendar?: ComponentBorderConfig;
  timeline?: ComponentBorderConfig;
  editor?: ComponentBorderConfig;
  picker?: ComponentBorderConfig;
  avatar?: ComponentBorderConfig;
  skeleton?: ComponentBorderConfig;
  section?: ComponentBorderConfig;
  list?: ComponentBorderConfig;
  carousel?: ComponentBorderConfig;
  media?: ComponentBorderConfig;
  navigation?: ComponentBorderConfig;
}

const UnderverseUIConfigContext = React.createContext<UnderverseUIConfig | null>(null);

/** Read the global UI config for Underverse components. */
export function useUnderverseUIConfig(): UnderverseUIConfig {
  return React.useContext(UnderverseUIConfigContext) ?? {};
}

export interface UnderverseConfigProviderProps {
  children: React.ReactNode;
  config?: UnderverseUIConfig;
}

/** Provider to configure global default styles/behaviors for Underverse components. Nested providers merge with parent config. */
export function UnderverseConfigProvider({ children, config }: UnderverseConfigProviderProps) {
  const parentConfig = React.useContext(UnderverseUIConfigContext);

  const mergedConfig = React.useMemo<UnderverseUIConfig | null>(() => {
    if (!config) return parentConfig;
    if (!parentConfig) return config;
    return {
      ...parentConfig,
      ...config,
    };
  }, [parentConfig, config]);

  if (!mergedConfig) return <>{children}</>;
  return <UnderverseUIConfigContext.Provider value={mergedConfig}>{children}</UnderverseUIConfigContext.Provider>;
}
