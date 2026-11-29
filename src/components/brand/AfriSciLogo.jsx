import React from "react";

// Icon-only logo URL
export const LOGO_ICON_URL = "/brand/logo-mark.png";
export const LOGO_ICON_REVERSE_URL = "/brand/logo-mark-reverse.png";
// Full logotype URL
export const LOGO_FULL_URL = "/brand/logo.png";
export const LOGO_REVERSE_URL = "/brand/logo-reverse.png";
export const SIGNATURE_URL = "/brand/signature.png";

/**
 * AfriSciLogo - renders the AfriSci Nexus brand logo.
 * variant: "icon" | "full" | "header"
 * theme: "light" | "dark"
 */
export default function AfriSciLogo({ variant = "header", theme = "dark", className = "" }) {
  if (variant === "icon") {
    return (
      <img
        src={LOGO_ICON_URL}
        alt="AfriSci Nexus Icon"
        className={`object-contain ${className}`}
        style={{ background: "transparent" }}
      />
    );
  }

  if (variant === "full") {
    return (
      <img
        src={LOGO_FULL_URL}
        alt="AfriSci Nexus"
        className={`object-contain ${className}`}
      />
    );
  }

  // variant === "header": the full logo, reversed (white and gold) on dark backgrounds
  return (
    <div className={`flex items-center group ${className}`}>
      <img
        src={theme === "dark" ? LOGO_REVERSE_URL : LOGO_FULL_URL}
        alt="AfriSci Nexus, African Scientific Excellence"
        className="h-14 w-auto object-contain group-hover:scale-[1.02] transition-transform duration-300"
      />
    </div>
  );
}
