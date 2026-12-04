"use client";

interface StatCardProps {
  icon: React.ReactNode;
  title: string;
  value: string;
  subtitle?: string;
  color?: string;
  bgColor?: string;
}

export function StatCard({
  icon,
  title,
  value,
  subtitle,
  color = "text-[#0F172A]",
  bgColor = "bg-[#F8FAFC] border-[#E2E8F0]",
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-[#64748B]">{title}</p>
          <p className={`mt-1.5 font-mono text-2xl font-bold tabular-nums tracking-tight ${color}`}>
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 truncate text-xs text-[#64748B]">{subtitle}</p>
          )}
        </div>
        <div
          className={`flex size-9 shrink-0 items-center justify-center rounded-lg border ${bgColor}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
