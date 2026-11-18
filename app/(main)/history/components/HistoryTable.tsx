"use client";

import { HistoryRow } from "./HistoryRow";
import type { HistoryItem } from "../page";

interface HistoryTableProps {
  data: HistoryItem[];
  onViewDetail: (id: string) => void;
  onDownloadTxt: (id: string) => void;
  onDownloadExcel: (id: string) => void;
}

export function HistoryTable({
  data,
  onViewDetail,
  onDownloadTxt,
  onDownloadExcel,
}: HistoryTableProps) {
  return (
    <div className="bg-gradient-to-br from-white to-gray-50 dark:from-slate-900 dark:to-slate-800 rounded-2xl shadow-lg border border-gray-200 dark:border-slate-700 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a]">
            <tr className="border-b-2 border-blue-500/30 text-xs uppercase tracking-wider">
              <th className="px-4 py-4 text-left text-white font-semibold">
                #
              </th>
              <th className="px-4 py-4 text-left text-white font-semibold">
                Mã đơn hàng
              </th>
              <th className="px-4 py-4 text-left text-white font-semibold">
                Sản phẩm
              </th>
              <th className="px-4 py-4 text-center text-white font-semibold">
                Số lượng
              </th>
              <th className="px-4 py-4 text-center text-white font-semibold">
                Thanh toán
              </th>
              <th className="px-4 py-4 text-center text-white font-semibold">
                Trạng thái
              </th>
              <th className="px-4 py-4 text-left text-white font-semibold">
                Thời gian mua
              </th>
              <th className="px-4 py-4 text-left text-white font-semibold">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <HistoryRow
                key={item.id}
                item={item}
                onViewDetail={onViewDetail}
                onDownloadTxt={onDownloadTxt}
                onDownloadExcel={onDownloadExcel}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
