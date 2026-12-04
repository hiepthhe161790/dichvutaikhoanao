"use client";

import { Eye, Copy, Download, FileSpreadsheet } from "lucide-react";
import type { HistoryItem } from "../page";
import { TableCell, TableRow } from "@/app/components/ui/table";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";

interface HistoryRowProps {
  item: HistoryItem;
  onViewDetail: (id: string) => void;
  onCopyAll: (id: string) => void;
  onDownloadTxt: (id: string) => void;
  onDownloadExcel: (id: string) => void;
}

export function HistoryRow({
  item,
  onViewDetail,
  onCopyAll,
  onDownloadTxt,
  onDownloadExcel,
}: HistoryRowProps) {
  const hasAccounts = Boolean(item.accounts && item.accounts.length > 0);

  return (
    <TableRow>
      <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
        {item.index}
      </TableCell>

      <TableCell>
        <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
          {item.transactionId}
        </span>
      </TableCell>

      <TableCell className="max-w-xs">
        <p className="truncate font-medium text-[#0F172A]" title={item.product}>
          {item.product}
        </p>
      </TableCell>

      <TableCell className="text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
        {item.quantity.toLocaleString("vi-VN")}
      </TableCell>

      <TableCell className="text-right font-mono text-xs font-bold text-[#059669] tabular-nums">
        {item.paid.toLocaleString("vi-VN")}đ
      </TableCell>

      <TableCell className="text-center">
        <Badge variant="success">{item.timeLeft}</Badge>
      </TableCell>

      <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
        {item.createdAt}
      </TableCell>

      <TableCell className="text-right">
        <div className="inline-flex items-center justify-end gap-1.5">
          <Button variant="default" size="xs" onClick={() => onViewDetail(item.id)}>
            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
            Xem tài khoản
          </Button>

          {hasAccounts && (
            <>
              <Button
                variant="outline"
                size="xs"
                onClick={() => onCopyAll(item.id)}
                title="Sao chép toàn bộ tài khoản"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                Copy
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => onDownloadTxt(item.id)}
                title="Tải file TXT"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                .txt
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => onDownloadExcel(item.id)}
                title="Tải file CSV / Excel"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
                .csv
              </Button>
            </>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
