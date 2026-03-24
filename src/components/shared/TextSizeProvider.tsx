"use client";

import { useEffect } from "react";

const SIZES: Record<string, string> = {
  normal: "1.125rem",       // 18px (current default)
  large: "1.25rem",         // 20px
  "extra-large": "1.375rem", // 22px
};

export type TextSize = "normal" | "large" | "extra-large";

export function TextSizeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const saved = localStorage.getItem("immoverwalt_text_size") as TextSize;
    if (saved && saved in SIZES) {
      document.documentElement.style.fontSize = SIZES[saved];
    }
  }, []);

  return <>{children}</>;
}
