import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// Class-name helper. The shadcn CLI (and React Bits Pro components installed
// through it) import `cn` from "@/lib/utils".
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
