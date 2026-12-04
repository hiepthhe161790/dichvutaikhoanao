"use client";

import { Toaster as Sonner, ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] shadow-md font-sans text-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100",
          description: "text-xs text-[#475569] dark:text-slate-400",
          actionButton: "rounded-lg bg-[#059669] text-white text-xs font-medium",
          cancelButton: "rounded-lg bg-[#F1F5F9] text-[#475569] text-xs font-medium",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
