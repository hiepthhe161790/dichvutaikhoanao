"use client";

import { useState, useEffect, useCallback } from "react";
import { AdminUser } from "../types";
import { PencilIcon, TrashIcon, PlusIcon, WalletIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";

interface UsersPageProps {
  onOpenUserModal: (user?: AdminUser, onSuccess?: () => void) => void;
}

export function UsersPage({ onOpenUserModal }: UsersPageProps) {
  const [userList, setUserList] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: limit.toString(),
      });
      if (searchQuery) params.append("search", searchQuery);
      if (roleFilter) params.append("role", roleFilter);
      if (statusFilter) params.append("status", statusFilter);

      const res = await fetch(`/api/admin/user?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setUserList(
          (data.data || []).map((u: any) => ({
            id: u._id,
            name: u.fullName || u.username || u.email?.split("@")[0] || "Người dùng",
            email: u.email,
            avatar: u.avatar,
            phone: u.phone || "",
            role: u.role === "user" ? "customer" : u.role || "customer",
            status: u.status === "banned" ? "blocked" : u.status || "active",
            balance: Number(u.balance) || 0,
            bonusPercentage: Number(u.bonusPercentage) || 0,
            createdAt: u.createdAt
              ? new Date(u.createdAt).toLocaleDateString("vi-VN")
              : "N/A",
            updatedAt: u.updatedAt,
            lastLogin: u.lastLogin,
            totalPurchased: u.totalPurchased || 0,
            totalSpent: u.totalSpent || 0,
          }))
        );
        if (data.pagination) {
          setTotalUsers(data.pagination.total);
          setTotalPages(Math.max(1, data.pagination.totalPages));
        }
      } else {
        toast.error(data.error || "Không thể tải danh sách người dùng");
      }
    } catch {
      toast.error("Lỗi khi tải danh sách người dùng");
    } finally {
      setLoading(false);
    }
  }, [currentPage, limit, searchQuery, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const handleDelete = async (userId: string, userName: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa người dùng "${userName}"?`)) return;
    try {
      const res = await fetch(`/api/admin/user/${userId}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Đã xóa người dùng thành công");
        fetchUsers();
      } else {
        toast.error(data.error || "Lỗi khi xóa người dùng");
      }
    } catch {
      toast.error("Lỗi khi xóa người dùng");
    }
  };

  const getRoleBadge = (role: string) => {
    const badges: Record<string, string> = {
      admin: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
      staff: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
      seller: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      customer: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
    };
    return badges[role] || badges.customer;
  };

  const getRoleLabel = (role: string) => {
    const labels: Record<string, string> = {
      admin: "Admin",
      staff: "Nhân viên",
      seller: "Đại lý",
      customer: "Khách hàng",
    };
    return labels[role] || role;
  };

  const getStatusBadge = (status: string) => {
    if (status === "active") {
      return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
    }
    if (status === "pending") {
      return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
    }
    return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
  };

  const getStatusLabel = (status: string) => {
    if (status === "active") return "Hoạt động";
    if (status === "pending") return "Chờ duyệt";
    return "Đã khóa";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-gray-900 dark:text-white text-2xl font-bold">Quản lý người dùng</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Quản lý tài khoản khách hàng, phân quyền và điều chỉnh số dư ví
          </p>
        </div>
        <button
          onClick={() => onOpenUserModal(undefined, fetchUsers)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:shadow-lg transition-all text-sm font-medium"
        >
          <PlusIcon className="w-5 h-5" />
          Thêm người dùng
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow p-4 space-y-4 border border-gray-200 dark:border-slate-700">
        <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
          <div className="flex flex-wrap gap-2 w-full lg:w-auto">
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white text-sm"
            >
              <option value="">Tất cả vai trò</option>
              <option value="customer">Khách hàng</option>
              <option value="staff">Nhân viên</option>
              <option value="admin">Quản trị viên</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white text-sm"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="blocked">Đã khóa</option>
              <option value="pending">Chờ kích hoạt</option>
            </select>
          </div>

          <div className="w-full lg:w-80">
            <input
              type="text"
              placeholder="Tìm email, họ tên, số điện thoại..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm"
            />
          </div>
        </div>
        <div className="text-sm text-gray-600 dark:text-gray-400">
          Tìm thấy <span className="font-semibold text-gray-900 dark:text-white">{totalUsers}</span> người dùng
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-md border border-gray-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
              <tr>
                <th className="px-6 py-4 text-left text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Người dùng
                </th>
                <th className="px-6 py-4 text-left text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Liên hệ
                </th>
                <th className="px-6 py-4 text-center text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Vai trò
                </th>
                <th className="px-6 py-4 text-center text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Trạng thái
                </th>
                <th className="px-6 py-4 text-center text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Khuyến mãi
                </th>
                <th className="px-6 py-4 text-right text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Số dư ví
                </th>
                <th className="px-6 py-4 text-left text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Ngày tạo
                </th>
                <th className="px-6 py-4 text-center text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                  Hành động
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
              {userList.map((user, index) => (
                <tr
                  key={user.id}
                  className={`hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors ${
                    index % 2 === 0 ? "bg-white dark:bg-slate-900" : "bg-gray-50/50 dark:bg-slate-800/50"
                  }`}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {user.avatar ? (
                        <img
                          src={user.avatar}
                          alt={user.name}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-gray-200 dark:ring-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold flex items-center justify-center shrink-0 text-sm">
                          {user.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span className="text-gray-900 dark:text-white font-medium">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="text-sm text-gray-800 dark:text-gray-200">{user.email}</span>
                      {user.phone && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">{user.phone}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getRoleBadge(user.role)}`}>
                      {getRoleLabel(user.role)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusBadge(user.status)}`}>
                      {getStatusLabel(user.status)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      +{user.bonusPercentage || 0}%
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right text-gray-900 dark:text-white font-semibold whitespace-nowrap">
                    {user.balance.toLocaleString("vi-VN")}đ
                  </td>
                  <td className="px-6 py-4 text-gray-700 dark:text-gray-300 text-sm whitespace-nowrap">
                    {user.createdAt}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => onOpenUserModal(user, fetchUsers)}
                        className="p-2 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-colors"
                        title="Cộng / Trừ số dư & Sửa thông tin"
                      >
                        <WalletIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onOpenUserModal(user, fetchUsers)}
                        className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                        title="Chỉnh sửa"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(user.id, user.name)}
                        className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        title="Xóa người dùng"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && (
            <div className="p-6 text-center text-gray-500 dark:text-gray-400">
              Đang tải danh sách người dùng...
            </div>
          )}
          {!loading && userList.length === 0 && (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              Không tìm thấy người dùng nào phù hợp
            </div>
          )}
        </div>
      </div>

      {/* Pagination */}
      {!loading && totalUsers > 0 && (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white dark:bg-slate-900 rounded-xl shadow p-4 border border-gray-200 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 dark:text-gray-400">Hiển thị:</label>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 border border-gray-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 text-sm"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-50 text-sm text-gray-900 dark:text-white"
            >
              Trước
            </button>
            <span className="text-sm text-gray-600 dark:text-gray-400 mx-2">
              Trang <span className="font-semibold text-gray-900 dark:text-white">{currentPage}</span> / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-50 text-sm text-gray-900 dark:text-white"
            >
              Sau
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
