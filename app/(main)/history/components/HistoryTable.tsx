"use client";

import { HistoryRow } from "./HistoryRow";
import type { HistoryItem } from "../page";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";

interface HistoryTableProps {
  data: HistoryItem[];
  onViewDetail: (id: string) => void;
  onCopyAll: (id: string) => void;
  onDownloadTxt: (id: string) => void;
  onDownloadExcel: (id: string) => void;
}

export function HistoryTable({
  data,
  onViewDetail,
  onCopyAll,
  onDownloadTxt,
  onDownloadExcel,
}: HistoryTableProps) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">#</TableHead>
            <TableHead>Mã đơn</TableHead>
            <TableHead>Sản phẩm</TableHead>
            <TableHead className="text-right">Số lượng</TableHead>
            <TableHead className="text-right">Thanh toán</TableHead>
            <TableHead className="text-center">Trạng thái</TableHead>
            <TableHead>Thời gian mua</TableHead>
            <TableHead className="text-right">Xuất dữ liệu</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item) => (
            <HistoryRow
              key={item.id}
              item={item}
              onViewDetail={onViewDetail}
              onCopyAll={onCopyAll}
              onDownloadTxt={onDownloadTxt}
              onDownloadExcel={onDownloadExcel}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
