"use client";

import { useEffect } from "react";
import { installSearchableSelects } from "../../../packages/ui/searchable-select";

export function DropdownSearch() {
  useEffect(installSearchableSelects, []);
  return null;
}
