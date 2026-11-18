"use client";

import {
  EyeIcon,
  DocumentArrowDownIcon,
  DocumentChartBarIcon,
} from "@heroicons/react/24/outline";
import type { HistoryItem } from "../page";

interface HistoryRowProps {
  item: HistoryItem;
  onViewDetail: (id: string) => void;
  onDownloadTxt: (id: string) => void;
  onDownloadExcel: (id: string) => void;
}

export function HistoryRow({
  item,
  onViewDetail,
  onDownloadTxt,
  onDownloadExcel,
}: HistoryRowProps) {
  return (
    <tr className="border-b border-gray-200 dark:border-slate-700 hover:bg-blue-50/40 dark:hover:bg-slate-800/60 transition-colors">
      {/* # Column */}
      <td className="px-4 py-4 text-gray-900 dark:text-gray-100 font-semibold text-sm">
        {item.index}
      </td>

      {/* Transaction ID Column */}
      <td className="px-4 py-4">
        <div className="px-3 py-1 bg-gray-100 dark:bg-slate-800 rounded-lg inline-block border border-gray-200 dark:border-slate-700">
          <span className="text-gray-900 dark:text-gray-100 font-mono text-sm font-medium">
            {item.transactionId}
          </span>
        </div>
      </td>

      {/* Product Column */}
      <td className="px-4 py-4">
        <p className="text-blue-700 dark:text-blue-400 font-medium max-w-md">
          {item.product}
        </p>
      </td>

      {/* Quantity Column */}
      <td className="px-4 py-4 text-center">
        <span className="px-3 py-1 bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 rounded-lg border border-purple-200 dark:border-purple-700 font-bold text-sm inline-block">
          {item.quantity}
        </span>
      </td>

      {/* Payment Column */}
      <td className="px-4 py-4 text-center">
        <div className="inline-flex items-center px-3 py-1 bg-green-50 dark:bg-green-900/30 rounded-lg border border-green-300 dark:border-green-700">
          <span className="text-green-700 dark:text-green-400 font-bold text-sm">
            {item.paid.toLocaleString("vi-VN")} đ
          </span>
        </div>
      </td>

      {/* Status Column */}
      <td className="px-4 py-4 text-center">
        <span className="px-3 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 rounded-lg border border-emerald-200 dark:border-emerald-700 font-semibold text-xs inline-block">
          {item.timeLeft}
        </span>
      </td>

      {/* Created At Column */}
      <td className="px-4 py-4">
        <span className="text-gray-600 dark:text-gray-400 text-sm">
          {item.createdAt}
        </span>
      </td>

      {/* Actions Column */}
      <td className="px-4 py-4">
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => onViewDetail(item.id)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition text-xs font-medium shadow-sm flex items-center gap-1"
            title="Xem danh sách tài khoản"
          >
            <EyeIcon className="w-4 h-4" />
            <span>Xem nick</span>
          </button>

          {item.accounts && item.accounts.length > 0 && (
            <button
              onClick={() => onDownloadTxt(item.id)}
              className="px-3 py-1.5 bg-slate-700 hover:bg-slate-800 text-white rounded-lg transition text-xs font-medium shadow-sm flex items-center gap-1"
              title="Tải file TXT"
            >
              <DocumentArrowDownIcon className="w-4 h-4" />
              <span>TXT</span>
            </button>
          )}

          {item.accounts && item.accounts.length > 0 && (
            <button
              onClick={() => onDownloadExcel(item.id)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition text-xs font-medium shadow-sm flex items-center gap-1"
              title="Tải file Excel (CSV)"
            >
              <DocumentChartBarIcon className="w-4 h-4" />
              <span>Excel</span>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
