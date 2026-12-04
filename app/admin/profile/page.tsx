"use client";

import { useState, useEffect } from "react";
import { useAuthContext } from "@/lib/context/AuthContext";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  Phone,
  Calendar,
  Clock,
  Pencil,
  Check,
  X,
  ShieldCheck,
  BarChart3,
  Users,
  ShoppingBag,
  Banknote,
  Settings,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { AdminSidebar } from "../components/AdminSidebar";
import { AdminNavbar } from "../components/AdminNavbar";
import { StatCard } from "../components/StatCard";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";

interface AdminProfile {
  _id: string;
  email: string;
  phone: string;
  fullName: string;
  username: string;
  role: "admin";
  status: "active" | "blocked" | "pending";
  permissions: string[];
  createdAt: string;
  lastLogin: string;
  avatar?: string;
}

interface AdminStats {
  totalUsers: number;
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  todayRevenue: number;
  activeUsers: number;
}

export default function AdminProfilePage() {
  const { user, updateUser } = useAuthContext();
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    email: "",
  });

  useEffect(() => {
    const fetchAdminProfile = async () => {
      try {
        setLoading(true);
        const response = await fetch("/api/admin/profile");

        if (!response.ok) {
          throw new Error("Failed to fetch admin profile");
        }

        const result = await response.json();

        if (result.success) {
          setAdminProfile(result.data);
          setStats(result.data.stats);
          setEditForm({
            fullName: result.data.fullName || "",
            phone: result.data.phone || "",
            email: result.data.email || "",
          });
        } else {
          toast.error(result.error || "Không thể tải hồ sơ quản trị");
        }
      } catch {
        toast.error("Lỗi khi tải thông tin hồ sơ quản trị");
      } finally {
        setLoading(false);
      }
    };

    if (user && user.role === "admin") {
      fetchAdminProfile();
    } else if (user) {
      setLoading(false);
    }
  }, [user]);

  const handleEdit = () => {
    if (adminProfile) {
      setEditForm({
        fullName: adminProfile.fullName,
        phone: adminProfile.phone,
        email: adminProfile.email,
      });
    }
    setIsEditing(true);
  };

  const handleSave = async () => {
    try {
      setUpdating(true);
      const response = await fetch("/api/admin/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setAdminProfile(result.data);
        updateUser(result.data);
        toast.success("Đã cập nhật hồ sơ quản trị thành công");
        setIsEditing(false);
      } else {
        toast.error(result.error || "Lỗi khi cập nhật thông tin");
      }
    } catch {
      toast.error("Lỗi kết nối, vui lòng thử lại");
    } finally {
      setUpdating(false);
    }
  };

  const formatCurrency = (amount?: number) => {
    return `${(Number(amount) || 0).toLocaleString("vi-VN")}đ`;
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Chưa cập nhật";
    const d = new Date(dateString);
    return Number.isNaN(d.getTime()) ? "Chưa cập nhật" : d.toLocaleString("vi-VN");
  };

  const handleNavigate = (page: string) => {
    setIsSidebarOpen(false);
    if (page === "change-password") {
      router.push("/admin/change-password");
    } else if (page === "profile") {
      router.push("/admin/profile");
    } else {
      router.push(`/admin?tab=${page}`);
    }
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <EmptyState
          icon={ShieldAlert}
          title="Truy cập bị từ chối"
          description="Bạn không có quyền truy cập trang hồ sơ Quản trị viên."
          action={
            <Button variant="outline" onClick={() => router.push("/admin")}>
              Quay lại trang quản trị
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC]">
      <AdminSidebar
        activePage="profile"
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNavigate={handleNavigate}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AdminNavbar
          title="Hồ sơ quản trị viên"
          onOpenSidebar={() => setIsSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-thin">
          <div className="mx-auto max-w-5xl space-y-5">
            {loading || !adminProfile ? (
              <div className="space-y-4">
                <Skeleton className="h-28 w-full rounded-xl" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-24 w-full rounded-xl" />
                  ))}
                </div>
                <Skeleton className="h-72 w-full rounded-xl" />
              </div>
            ) : (
              <>
                {/* Identity Summary */}
                <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                      <ShieldCheck className="size-6" strokeWidth={1.75} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-lg font-semibold text-[#0F172A]">
                          {adminProfile.fullName}
                        </h1>
                        <Badge
                          variant={
                            adminProfile.status === "active"
                              ? "success"
                              : "destructive"
                          }
                        >
                          {adminProfile.status === "active"
                            ? "Đang hoạt động"
                            : "Tạm khóa"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-[#64748B]">
                        @{adminProfile.username} • Quản trị viên toàn quyền
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleNavigate("change-password")}
                    >
                      <KeyRound className="size-3.5" strokeWidth={1.75} />
                      Đổi mật khẩu
                    </Button>
                    {!isEditing ? (
                      <Button size="sm" onClick={handleEdit}>
                        <Pencil className="size-3.5" strokeWidth={1.75} />
                        Chỉnh sửa hồ sơ
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIsEditing(false)}
                          disabled={updating}
                        >
                          <X className="size-3.5" strokeWidth={1.75} />
                          Hủy
                        </Button>
                        <Button size="sm" onClick={handleSave} loading={updating}>
                          <Check className="size-3.5" strokeWidth={1.75} />
                          Lưu thay đổi
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* Live Operational Stats */}
                {stats && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                      icon={
                        <Users className="size-4 text-[#059669]" strokeWidth={1.75} />
                      }
                      title="Tổng người dùng"
                      value={(stats.totalUsers || 0).toLocaleString("vi-VN")}
                      bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
                    />
                    <StatCard
                      icon={
                        <ShoppingBag
                          className="size-4 text-[#0F172A]"
                          strokeWidth={1.75}
                        />
                      }
                      title="Tổng đơn hàng"
                      value={(stats.totalOrders || 0).toLocaleString("vi-VN")}
                    />
                    <StatCard
                      icon={
                        <Banknote
                          className="size-4 text-[#059669]"
                          strokeWidth={1.75}
                        />
                      }
                      title="Tổng doanh thu"
                      value={formatCurrency(stats.totalRevenue)}
                      color="text-[#059669]"
                      bgColor="bg-[#ECFDF5] border-[#A7F3D0]"
                    />
                    <StatCard
                      icon={
                        <Clock className="size-4 text-[#D97706]" strokeWidth={1.75} />
                      }
                      title="Đơn chờ xử lý"
                      value={(stats.pendingOrders || 0).toString()}
                      color="text-[#D97706]"
                      bgColor="bg-[#FFFBEB] border-[#FDE68A]"
                    />
                  </div>
                )}

                {/* Main Grid */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                  {/* Personal Info + Permissions */}
                  <div className="space-y-5 lg:col-span-2">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                      <h2 className="border-b border-[#E2E8F0] pb-2.5 text-sm font-semibold text-[#0F172A]">
                        Thông tin định danh
                      </h2>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                            Họ và tên
                          </label>
                          {isEditing ? (
                            <Input
                              type="text"
                              value={editForm.fullName}
                              onChange={(e) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  fullName: e.target.value,
                                }))
                              }
                            />
                          ) : (
                            <div className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A]">
                              <User
                                className="size-4 text-[#64748B]"
                                strokeWidth={1.75}
                              />
                              <span>{adminProfile.fullName}</span>
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                            Tên đăng nhập
                          </label>
                          <div className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-sm text-[#475569]">
                            <span>@{adminProfile.username}</span>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                            Địa chỉ Email
                          </label>
                          {isEditing ? (
                            <Input
                              type="email"
                              value={editForm.email}
                              onChange={(e) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  email: e.target.value,
                                }))
                              }
                            />
                          ) : (
                            <div className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-sm text-[#0F172A]">
                              <Mail
                                className="size-4 text-[#64748B]"
                                strokeWidth={1.75}
                              />
                              <span className="truncate">{adminProfile.email}</span>
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                            Số điện thoại
                          </label>
                          {isEditing ? (
                            <Input
                              type="tel"
                              value={editForm.phone}
                              onChange={(e) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  phone: e.target.value,
                                }))
                              }
                              className="font-mono tabular-nums"
                            />
                          ) : (
                            <div className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-sm tabular-nums text-[#0F172A]">
                              <Phone
                                className="size-4 text-[#64748B]"
                                strokeWidth={1.75}
                              />
                              <span>{adminProfile.phone || "—"}</span>
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                            Ngày khởi tạo
                          </label>
                          <div className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-xs tabular-nums text-[#475569]">
                            <Calendar
                              className="size-4 text-[#64748B]"
                              strokeWidth={1.75}
                            />
                            <span>{formatDate(adminProfile.createdAt)}</span>
                          </div>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                            Đăng nhập gần nhất
                          </label>
                          <div className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 font-mono text-xs tabular-nums text-[#475569]">
                            <Clock
                              className="size-4 text-[#64748B]"
                              strokeWidth={1.75}
                            />
                            <span>{formatDate(adminProfile.lastLogin)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Permissions */}
                    {adminProfile.permissions &&
                      adminProfile.permissions.length > 0 && (
                        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                          <h2 className="border-b border-[#E2E8F0] pb-2.5 text-sm font-semibold text-[#0F172A]">
                            Phạm vi quyền hạn được cấp
                          </h2>
                          <div className="flex flex-wrap gap-2">
                            {adminProfile.permissions.map((permission, index) => (
                              <Badge key={index} variant="success">
                                <ShieldCheck
                                  className="size-3"
                                  strokeWidth={1.75}
                                />
                                {permission
                                  .replace(".", " → ")
                                  .replace("manage", "quản lý")}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>

                  {/* Quick Shortcuts */}
                  <div className="space-y-5">
                    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2.5">
                      <h2 className="border-b border-[#E2E8F0] pb-2.5 text-sm font-semibold text-[#0F172A]">
                        Điều hướng nhanh
                      </h2>

                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => handleNavigate("reports")}
                      >
                        <BarChart3 className="size-4 text-[#64748B]" strokeWidth={1.75} />
                        Báo cáo & Thống kê
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => handleNavigate("users")}
                      >
                        <Users className="size-4 text-[#64748B]" strokeWidth={1.75} />
                        Người dùng & Số dư
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => handleNavigate("settings")}
                      >
                        <Settings className="size-4 text-[#64748B]" strokeWidth={1.75} />
                        Cài đặt hệ thống
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => handleNavigate("change-password")}
                      >
                        <KeyRound className="size-4 text-[#64748B]" strokeWidth={1.75} />
                        Đổi mật khẩu quản trị
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
