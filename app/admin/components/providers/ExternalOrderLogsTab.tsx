"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";

export function ExternalOrderLogsTab() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [totalPages, setTotalPages] = useState(1);
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchLogs();
  }, [page, statusFilter]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });
      if (statusFilter) params.append("status", statusFilter);
      const res = await fetch(`/api/admin/external-order-logs?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.data || []);
        setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
      } else {
        toast.error(data.error || "Không thể tải lịch sử giao dịch API ngoài");
      }
    } catch (e) {
      console.error(e);
      toast.error("Lỗi kết nối khi tải lịch sử API ngoài");
    } finally {
      setLoading(false);
    }
  };

  const handleReconcile = async (log: any, action: "refund" | "complete") => {
    const heldStr = (log.heldAmount || 0).toLocaleString("vi-VN");
    const confirmMsg =
      action === "refund"
        ? `Xác nhận HOÀN TIỀN ${heldStr}đ vào ví cho khách hàng (${log.userId?.email || "N/A"})?`
        : `Xác nhận đơn hàng này đã được giao cho khách và đóng trạng thái đối soát?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      setProcessingId(log._id);
      const res = await fetch("/api/admin/external-order-logs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logId: log._id, action }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Đã xử lý đối soát thành công");
        fetchLogs();
      } else {
        toast.error(data.error || "Không thể xử lý đối soát");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("vi-VN");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
            Lịch sử Gọi API & Đối soát (Logs)
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Các đơn bị timeout (Đang chờ đối soát) được tạm giữ tiền để bảo vệ ví đại lý — bấm Hoàn tiền hoặc Đã giao sau khi kiểm tra bên web đối tác.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-sm px-3 py-1.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="pending">Cần đối soát (Pending)</option>
            <option value="success">Thành công</option>
            <option value="failed">Thất bại / Đã hoàn</option>
          </select>
          <button
            onClick={() => fetchLogs()}
            className="text-sm px-3 py-1.5 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-200"
          >
            Làm mới
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">Đang tải dữ liệu...</div>
      ) : (
        <>
          <div className="overflow-x-auto border border-gray-200 dark:border-slate-700 rounded-xl">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-300">
                <tr>
                  <th className="p-3">Thời gian</th>
                  <th className="p-3">Nhà cung cấp / Khách</th>
                  <th className="p-3">Sản phẩm / SL</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3">Tiền tạm giữ</th>
                  <th className="p-3">Kết quả / Lỗi</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-gray-50 dark:hover:bg-slate-800/60">
                    <td className="p-3 whitespace-nowrap text-gray-800 dark:text-gray-200">
                      {formatDate(log.createdAt)}
                      <div className="text-xs text-gray-400">{log.durationMs}ms</div>
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {log.providerId?.name || "Unknown"}
                      </div>
                      {log.userId?.email && (
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {log.userId.email}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-gray-800 dark:text-gray-200">
                      <div>SP ngoài: {log.externalProductId}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        SL: {log.quantity} {log.localProductId?.title ? `• ${log.localProductId.title}` : ""}
                      </div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          log.status === "success"
                            ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                            : log.status === "failed"
                            ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 animate-pulse"
                        }`}
                      >
                        {log.status === "pending"
                          ? "Cần đối soát"
                          : log.status === "success"
                          ? "Thành công"
                          : "Thất bại"}
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-gray-900 dark:text-white whitespace-nowrap">
                      {log.heldAmount > 0 ? `${log.heldAmount.toLocaleString("vi-VN")}đ` : "—"}
                    </td>
                    <td className="p-3 text-xs max-w-[220px] truncate text-red-500 dark:text-red-400" title={log.errorMessage}>
                      {log.errorMessage ||
                        (log.status === "success" ? `${log.parsedAccounts?.length || 0} tài khoản` : "-")}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {log.status === "pending" && (
                          <>
                            <button
                              disabled={processingId === log._id}
                              onClick={() => handleReconcile(log, "refund")}
                              className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-medium disabled:opacity-50"
                            >
                              Hoàn tiền
                            </button>
                            <button
                              disabled={processingId === log._id}
                              onClick={() => handleReconcile(log, "complete")}
                              className="px-2.5 py-1 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-medium disabled:opacity-50"
                            >
                              Đã giao
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="text-blue-600 dark:text-blue-400 hover:underline text-xs font-medium"
                        >
                          Chi tiết
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-gray-500 dark:text-gray-400">
                      Chưa có giao dịch API ngoài nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <button
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded disabled:opacity-50 text-gray-700 dark:text-gray-200"
              >
                Trước
              </button>
              <span className="px-3 py-1 text-gray-700 dark:text-gray-300">
                Trang {page} / {totalPages}
              </span>
              <button
                disabled={page === totalPages}
                onClick={() => setPage(page + 1)}
                className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded disabled:opacity-50 text-gray-700 dark:text-gray-200"
              >
                Sau
              </button>
            </div>
          )}
        </>
      )}

      {selectedLog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
            <div className="p-4 border-b border-gray-200 dark:border-slate-700 flex justify-between items-center bg-gray-50 dark:bg-slate-800 rounded-t-xl">
              <h3 className="font-bold text-gray-900 dark:text-white">
                Chi tiết Log: {selectedLog._id}
              </h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-gray-500 hover:text-gray-900 dark:hover:text-white text-sm font-medium"
              >
                Đóng
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="font-semibold text-sm mb-2 text-gray-700 dark:text-gray-300">
                  Raw Request (Params/Body)
                </h4>
                <pre className="bg-slate-950 text-green-400 p-4 rounded-lg text-xs overflow-x-auto h-[320px]">
                  {JSON.stringify(selectedLog.rawRequest, null, 2)}
                </pre>
              </div>
              <div>
                <h4 className="font-semibold text-sm mb-2 text-gray-700 dark:text-gray-300">
                  Raw Response (Từ Provider)
                </h4>
                <pre className="bg-slate-950 text-green-400 p-4 rounded-lg text-xs overflow-x-auto h-[320px]">
                  {JSON.stringify(selectedLog.rawResponse, null, 2)}
                </pre>
              </div>
              <div className="md:col-span-2">
                <h4 className="font-semibold text-sm mb-2 text-gray-700 dark:text-gray-300">
                  Parsed Accounts (Kết quả giải mã)
                </h4>
                <pre className="bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-slate-700 p-4 rounded-lg text-xs overflow-x-auto max-h-[200px]">
                  {JSON.stringify(selectedLog.parsedAccounts, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
