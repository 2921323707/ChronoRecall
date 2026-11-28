import React from "react";
import { cn } from "@/lib/utils";

interface BrandSearchIconProps {
  className?: string;
}

/**
 * Open-source Tabler Icons `clock-search` (MIT License) — transparent background vector icon.
 */
export const BrandSearchIcon: React.FC<BrandSearchIconProps> = ({ className }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0 bg-transparent", className)}
    >
      <path d="M20.993 11.646a9 9 0 1 0-9.318 9.348" />
      <path d="M12 7v5l1.5 1.5" />
      <circle cx="18" cy="18" r="3.2" />
      <path d="m20.3 20.3 1.9 1.9" />
    </svg>
  );
};
