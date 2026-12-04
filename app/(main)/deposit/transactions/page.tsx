'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowsRightLeftIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  WalletIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';
import { ProtectedRoute } from '@/lib/components/ProtectedRoute';
import { useAuthContext } from '@/lib/context/AuthContext';

interface LedgerTransaction {
  _id: string;
  type: 'deposit' | 'withdraw' | 'purchase' | 'refund' | 'admin_adjust';
  amount: number;
  status: 'pending' | 'completed' | 'failed';
  method: string;
  description: string;
  balanceBefore: number;
  balanceAfter: number;
  createdAt: string;
}

export default function WalletTransactionsPage() {
  const { user } = useAuthContext();
  const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [summary, setSummary] = useState({ totalIn: 0, totalOut: 0 });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  const fetchLedger = useCallback(
    async (targetPage = 1, targetType = typeFilter) => {
      if (!user?._id) return;
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: '15',
        });
        if (targetType) params.set('type', targetType);

        const res = await fetch(`/api/user/transactions?${params.toString()}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Không thể tải biến động số dư');
        }
        setTransactions(json.data || []);
        if (json.summary) setSummary(json.summary);
        if (json.pagination) setPagination(json.pagination);
      } catch (err: any) {
        setError(err.message || 'Đã xảy ra lỗi khi tải dữ liệu');
      } finally {
        setLoading(false);
      }
    },
    [user?._id, typeFilter]
  );

  useEffect(() => {
    if (user?._id) {
      fetchLedger(1, typeFilter);
    }
  }, [user?._id, typeFilter, fetchLedger]);

  const getTypeLabel = (tx: LedgerTransaction) => {
    switch (tx.type) {
      case 'deposit':
        return {
          text: 'Nạp tiền',
          badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
        };
      case 'purchase':
        return {
          text: 'Thanh toán đơn',
          badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
        };
      case 'refund':
        return {
          text: 'Hoàn tiền ví',
          badge: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
        };
      case 'admin_adjust':
        return {
          text: 'Điều chỉnh số dư',
          badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
        };
      case 'withdraw':
        return {
          text: 'Trừ ví',
          badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
        };
      default:
        return {
          text: tx.type,
          badge: 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-gray-300',
        };
    }
  };

  const getStatusBadge = (status: LedgerTransaction['status']) => {
    if (status === 'completed') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
          Hoàn tất
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
          Đang tạm giữ
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
        Thất bại
      </span>
    );
  };

  const getSignedDelta = (tx: LedgerTransaction): number => {
    if (typeof tx.balanceAfter === 'number' && typeof tx.balanceBefore === 'number') {
      const diff = tx.balanceAfter - tx.balanceBefore;
      if (diff !== 0) return diff;
    }
    if (tx.type === 'deposit' || tx.type === 'refund') return Math.abs(tx.amount);
    return -Math.abs(tx.amount);
  };

  return (
    <ProtectedRoute>
      <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <ArrowsRightLeftIcon className="w-7 h-7 text-blue-600" />
              Biến động số dư
            </h1>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              Sổ cái đối soát chi tiết mọi giao dịch cộng/trừ ví của bạn theo thời gian thực.
            </p>
          </div>
          <Link
            href="/deposit/invoice"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700 transition"
          >
            <DocumentTextIcon className="w-4 h-4 text-blue-600" />
            Xem hóa đơn nạp tiền
          </Link>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-gray-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-900/30 text-blue-600">
                <WalletIcon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Số dư hiện tại
                </p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {(user?.balance || 0).toLocaleString('vi-VN')} đ
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-gray-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600">
                <ArrowTrendingUpIcon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Tổng tiền vào (Nạp & Hoàn)
                </p>
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  +{summary.totalIn.toLocaleString('vi-VN')} đ
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-gray-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-900/30 text-rose-600">
                <ArrowTrendingDownIcon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Tổng tiền ra (Mua hàng)
                </p>
                <p className="text-2xl font-bold text-rose-600 dark:text-rose-400">
                  -{summary.totalOut.toLocaleString('vi-VN')} đ
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          {[
            { value: '', label: 'Tất cả giao dịch' },
            { value: 'deposit', label: 'Nạp tiền' },
            { value: 'purchase', label: 'Mua hàng' },
            { value: 'refund', label: 'Hoàn tiền' },
            { value: 'admin_adjust', label: 'Điều chỉnh' },
          ].map((item) => (
            <button
              key={item.value}
              onClick={() => setTypeFilter(item.value)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                typeFilter === item.value
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-slate-800/80 border-b border-gray-200 dark:border-slate-700">
                <tr>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase">
                    Thời gian
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase">
                    Phân loại
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase">
                    Số tiền biến động
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase">
                    Số dư trước → sau
                  </th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase">
                    Nội dung
                  </th>
                  <th className="px-5 py-3.5 text-center text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase">
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-gray-500 dark:text-gray-400">
                      Đang tải sổ cái giao dịch...
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-gray-500 dark:text-gray-400">
                      Chưa có giao dịch biến động số dư nào phù hợp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => {
                    const typeInfo = getTypeLabel(tx);
                    const delta = getSignedDelta(tx);
                    const isPositive = delta >= 0;

                    return (
                      <tr key={tx._id} className="hover:bg-gray-50/70 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="px-5 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 text-xs">
                          {new Date(tx.createdAt).toLocaleString('vi-VN')}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${typeInfo.badge}`}>
                            {typeInfo.text}
                          </span>
                        </td>
                        <td
                          className={`px-5 py-4 whitespace-nowrap text-right font-bold ${
                            isPositive
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {delta.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-right font-mono text-xs text-gray-600 dark:text-gray-300">
                          {(tx.balanceBefore ?? 0).toLocaleString('vi-VN')}đ →{' '}
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {(tx.balanceAfter ?? 0).toLocaleString('vi-VN')}đ
                          </span>
                        </td>
                        <td className="px-5 py-4 text-gray-800 dark:text-gray-200 max-w-md">
                          {tx.description}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-center">
                          {getStatusBadge(tx.status)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-4 border-t border-gray-200 dark:border-slate-800">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Trang {pagination.page} / {pagination.totalPages} (Tổng {pagination.total} bản ghi)
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => fetchLedger(pagination.page - 1, typeFilter)}
                  disabled={pagination.page <= 1}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 disabled:opacity-40 hover:bg-gray-200"
                >
                  Trước
                </button>
                <button
                  onClick={() => fetchLedger(pagination.page + 1, typeFilter)}
                  disabled={pagination.page >= pagination.totalPages}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 disabled:opacity-40 hover:bg-gray-200"
                >
                  Tiếp
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
