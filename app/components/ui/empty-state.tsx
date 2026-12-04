import * as React from "react";
import { Inbox, type LucideIcon } from "lucide-react";
import { cn } from "./utils";

export interface EmptyStateProps extends React.ComponentProps<"div"> {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900",
        className
      )}
      {...props}
    >
      <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-400">
        <Icon className="size-5" strokeWidth={1.75} />
      </div>
      <h4 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
        {title}
      </h4>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-[#475569] leading-relaxed dark:text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex items-center gap-2">{action}</div>}
    </div>
  );
}
