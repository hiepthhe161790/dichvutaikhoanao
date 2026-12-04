"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuthContext } from "@/lib/context/AuthContext";
import { useRouter } from "next/navigation";
import {
  User,
  Wallet,
  TrendingUp,
  ShoppingBag,
  Pencil,
  Check,
  X,
  RefreshCw,
  KeyRound,
  Code2,
  Eye,
  EyeOff,
  Copy,
  AlertTriangle,
  ChevronRight,
  ArrowLeftRight,
} from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { ConfirmDialog } from "@/app/components/ui/confirm-dialog";

interface UserProfile {
  _id: string;
  email: string;
  phone: string;
  fullName: string;
  username: string;
  role: "customer" | "admin" | "seller";
  status: "active" | "blocked" | "pending";
  balance: number;
  totalPurchased: number;
  totalSpent: number;
  totalDeposited?: number;
  createdAt: string;
  lastLogin: string;
  avatar?: string;
}

function ProfilePageContent() {
  const { user, updateUser } = useAuthContext();
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [profileData, setProfileData] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    email: "",
  });
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [apiEnabled, setApiEnabled] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [generatingApi, setGeneratingApi] = useState(false);
  const [isNewKeyCreated, setIsNewKeyCreated] = useState(false);
  const [confirmRegenOpen, setConfirmRegenOpen] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const response = await fetch("/api/user/profile");

        if (!response.ok) {
          throw new Error("Failed to fetch profile");
        }

        const result = await response.json();

        if (result.success) {
          setProfileData(result.data);
          setEditForm({
            fullName: result.data.fullName || "",
            phone: result.data.phone || "",
            email: result.data.email || "",
          });
        } else {
          toast.error(result.error || "Không thể tải thông tin hồ sơ");
        }

        const apiResponse = await fetch("/api/user/api-key");
        const apiResult = await apiResponse.json();
        if (apiResult.success) {
          setApiKey(apiResult.apiKey);
          setApiEnabled(apiResult.apiEnabled);
        }
      } catch (error) {
        console.error("Fetch profile error:", error);
        toast.error("Lỗi khi tải thông tin hồ sơ");
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchProfile();
    }
  }, [user]);

  const handleEdit = () => {
    if (profileData) {
      setEditForm({
        fullName: profileData.fullName,
        phone: profileData.phone,
        email: profileData.email,
      });
    }
    setIsEditing(true);
  };

  const handleSave = async () => {
    try {
      setUpdating(true);

      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(editForm),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setProfileData(result.data);
        updateUser(result.data);
        toast.success("Đã cập nhật thông tin hồ sơ");
        setIsEditing(false);
      } else {
        toast.error(result.error || "Không thể cập nhật thông tin");
      }
    } catch (error) {
      console.error("Update profile error:", error);
      toast.error("Lỗi kết nối, vui lòng thử lại");
    } finally {
      setUpdating(false);
    }
  };

  const executeGenerateApiKey = async () => {
    try {
      setGeneratingApi(true);
      const response = await fetch("/api/user/api-key", {
        method: "POST",
      });
      const result = await response.json();
      if (response.ok && result.success) {
        setApiKey(result.apiKey);
        setApiEnabled(result.apiEnabled);
        setIsNewKeyCreated(true);
        setShowApiKey(true);
        setConfirmRegenOpen(false);
        toast.success("Đã cấp khóa API Key mới");
      } else {
        toast.error(result.error || "Lỗi khi cấp API Key");
      }
    } catch (error) {
      console.error("Generate API Key error:", error);
      toast.error("Lỗi kết nối, vui lòng thử lại");
    } finally {
      setGeneratingApi(false);
    }
  };

  const handleCopyApiKey = () => {
    if (apiKey) {
      navigator.clipboard.writeText(apiKey);
      toast.success("Đã sao chép API Key");
    }
  };

  const formatCurrency = (amount?: number) => {
    return (Number(amount) || 0).toLocaleString("vi-VN") + "đ";
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Chưa ghi nhận";
    const d = new Date(dateString);
    return isNaN(d.getTime()) ? "Chưa ghi nhận" : d.toLocaleString("vi-VN");
  };

  const roleLabel = (role: string) => {
    if (role === "admin") return "Quản trị viên";
    if (role === "seller") return "Đại lý";
    return "Thành viên";
  };

  if (loading || !profileData) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        <Skeleton className="h-24 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header Summary Card */}
      <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
            <User className="h-6 w-6" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-bold text-[#0F172A]">{profileData.fullName}</h1>
              <Badge variant="secondary">{roleLabel(profileData.role)}</Badge>
              <Badge variant={profileData.status === "active" ? "success" : "warning"}>
                {profileData.status === "active" ? "Đang hoạt động" : "Tạm khóa"}
              </Badge>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#475569] font-mono">{profileData.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/change-password">
              <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} />
              Đổi mật khẩu
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/deposit">
              <Wallet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Nạp tiền ví
            </Link>
          </Button>
        </div>
      </div>

      {/* 3 Financial Metrics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
            <Wallet className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-xs text-[#475569]">Số dư khả dụng</p>
            <p className="font-mono text-xl font-bold text-[#059669] tabular-nums">
              {formatCurrency(profileData.balance)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
            <TrendingUp className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-xs text-[#475569]">Tổng tiền đã nạp</p>
            <p className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(profileData.totalDeposited || 0)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
            <ShoppingBag className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-xs text-[#475569]">
              Tổng chi tiêu ({profileData.totalPurchased} đơn)
            </p>
            <p className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
              {formatCurrency(profileData.totalSpent)}
            </p>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Personal Information Card */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Thông tin định danh</h2>
                <p className="text-xs text-[#475569]">
                  Thông tin liên hệ nhận hóa đơn và đối soát bảo hành.
                </p>
              </div>

              {!isEditing ? (
                <Button variant="outline" size="xs" onClick={handleEdit}>
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Chỉnh sửa
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setIsEditing(false)}
                    disabled={updating}
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Hủy
                  </Button>
                  <Button size="xs" onClick={handleSave} loading={updating} disabled={updating}>
                    <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Lưu thay đổi
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#475569]">Họ và tên</Label>
                {isEditing ? (
                  <Input
                    type="text"
                    value={editForm.fullName}
                    onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))}
                  />
                ) : (
                  <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 font-semibold text-[#0F172A]">
                    {profileData.fullName}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#475569]">Tên định danh</Label>
                <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A]">
                  @{profileData.username || profileData.email.split("@")[0]}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#475569]">Địa chỉ Email</Label>
                {isEditing ? (
                  <Input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  />
                ) : (
                  <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A]">
                    {profileData.email}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#475569]">Số điện thoại</Label>
                {isEditing ? (
                  <Input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                    className="font-mono tabular-nums"
                  />
                ) : (
                  <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A] tabular-nums">
                    {profileData.phone}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#475569]">Ngày tham gia</Label>
                <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 font-mono text-[#475569] tabular-nums">
                  {formatDate(profileData.createdAt)}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-[#475569]">Đăng nhập gần nhất</Label>
                <div className="rounded-lg bg-[#F8FAFC] px-3 py-2 font-mono text-[#475569] tabular-nums">
                  {formatDate(profileData.lastLogin)}
                </div>
              </div>
            </div>
          </div>

          {/* Developer API Card */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Khóa kết nối Developer API</h2>
                  <p className="text-xs text-[#475569]">
                    Dùng để mua tài khoản tự động từ hệ thống của đại lý.
                  </p>
                </div>
              </div>
              <Link href="/api-docs" className="text-xs font-semibold text-[#059669] hover:underline">
                Tài liệu API →
              </Link>
            </div>

            {apiKey ? (
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Input
                      type={showApiKey ? "text" : "password"}
                      value={apiKey}
                      readOnly
                      className="pr-10 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey(!showApiKey)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#475569] hover:text-[#0F172A]"
                    >
                      {showApiKey ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={handleCopyApiKey}>
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Sao chép
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmRegenOpen(true)}
                      disabled={generatingApi}
                      className="text-red-600 hover:text-red-700"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${generatingApi ? "animate-spin" : ""}`}
                        strokeWidth={1.75}
                      />
                      Đổi khóa mới
                    </Button>
                  </div>
                </div>

                {isNewKeyCreated && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]"
                      strokeWidth={1.75}
                    />
                    <span>
                      <strong>Lưu khóa ngay:</strong> Khóa API đầy đủ chỉ hiển thị một lần duy nhất ngay sau khi tạo. Sau khi tải lại trang, hệ thống chỉ hiển thị mã đã che.
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-[#475569]">Trạng thái kết nối API</span>
                  <Badge variant={apiEnabled ? "success" : "destructive"}>
                    {apiEnabled ? "Đang kích hoạt" : "Đã vô hiệu hóa"}
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs text-[#475569]">
                  Tài khoản của bạn chưa khởi tạo khóa Developer API Key.
                </span>
                <Button
                  size="sm"
                  onClick={executeGenerateApiKey}
                  loading={generatingApi}
                  disabled={generatingApi}
                >
                  <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Khởi tạo API Key
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Shortcuts */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="border-b border-[#E2E8F0] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#0F172A]">Lối tắt tài khoản</h3>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {[
              {
                title: "Nạp tiền vào ví",
                desc: "Quét QR tự động PayOS hoặc nạp thẻ cào",
                href: "/deposit",
                icon: Wallet,
              },
              {
                title: "Lịch sử đơn hàng",
                desc: "Sao chép và tải file tài khoản đã mua",
                href: "/history",
                icon: ShoppingBag,
              },
              {
                title: "Sổ cái biến động số dư",
                desc: "Đối soát chi tiết các khoản cộng và trừ ví",
                href: "/deposit/transactions",
                icon: ArrowLeftRight,
              },
              {
                title: "Đổi mật khẩu đăng nhập",
                desc: "Cập nhật mật khẩu định kỳ để bảo vệ ví",
                href: "/change-password",
                icon: KeyRound,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => router.push(item.href)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]">
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F172A]">{item.title}</p>
                      <p className="truncate text-[11px] text-[#475569]">{item.desc}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#94A3B8]" strokeWidth={1.75} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Confirm Regenerate API Key */}
      <ConfirmDialog
        open={confirmRegenOpen}
        onOpenChange={setConfirmRegenOpen}
        title="Đổi mới khóa API Key?"
        description="Khóa API Key cũ sẽ lập tức bị vô hiệu hóa. Mọi hệ thống hoặc tool đang gắn khóa cũ sẽ ngừng hoạt động cho đến khi bạn cập nhật khóa mới."
        confirmText="Xác nhận tạo khóa mới"
        variant="destructive"
        loading={generatingApi}
        onConfirm={executeGenerateApiKey}
      />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfilePageContent />
    </ProtectedRoute>
  );
}
