"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Minus,
  Plus,
  Wallet,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { Product } from "../data/products";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "./ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./ui/table";
import { useAuthContext } from "@/lib/context/AuthContext";

interface ProductTableProps {
  title: string;
  products: Product[];
  onBuy: (productId: string, quantity: number) => void;
}

interface PurchasedAccountItem {
  username?: string;
  password?: string;
  email?: string;
  emailPassword?: string;
  phone?: string;
  additionalInfo?: Record<string, any>;
  raw?: string;
}

interface PurchasedResult {
  orderId: string;
  status?: string;
  quantity: number;
  totalPrice: number;
  productTitle: string;
  accounts: PurchasedAccountItem[];
}

const PLATFORM_BADGES: Record<string, { label: string; className: string }> = {
  shopee: {
    label: "Shopee",
    className: "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]",
  },
  tiktok: {
    label: "TikTok",
    className: "border-[#CBD5E1] bg-[#F1F5F9] text-[#0F172A]",
  },
  gmail: {
    label: "Gmail",
    className: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
  },
  hotmail: {
    label: "Hotmail",
    className: "border-[#BAE6FD] bg-[#F0F9FF] text-[#0369A1]",
  },
  lazada: {
    label: "Lazada",
    className: "border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA]",
  },
};

const PRESET_QUANTITIES = [1, 5, 10, 20, 50];

export function ProductTable({ title, products, onBuy }: ProductTableProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [purchasedResult, setPurchasedResult] = useState<PurchasedResult | null>(null);
  const [copiedLineIndex, setCopiedLineIndex] = useState<number | null>(null);
  const { user, revalidateAuth } = useAuthContext();

  const selectedProduct = products.find((p) => p._id === selectedProductId);
  const maxLocalQuantity =
    selectedProduct && selectedProduct.quantity > 0 ? selectedProduct.quantity : 1000;

  const handleBuyClick = (productId: string) => {
    setSelectedProductId(productId);
    setQuantity(1);
    setError("");
    setPurchasedResult(null);
    setCopiedLineIndex(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = (open: boolean) => {
    if (!open && isLoading) return;
    setIsModalOpen(open);
    if (!open) {
      setPurchasedResult(null);
      setError("");
      setCopiedLineIndex(null);
    }
  };

  const clampQuantity = (val: number) => {
    if (!Number.isFinite(val) || val < 1) return 1;
    return Math.min(val, maxLocalQuantity);
  };

  const formatAccountLine = (acc: PurchasedAccountItem) => {
    if (acc.raw) return acc.raw;
    return [
      acc.username,
      acc.password,
      acc.phone,
      acc.email,
      acc.emailPassword,
      acc.additionalInfo?.extra1,
      acc.additionalInfo?.extra2,
    ]
      .filter((p) => p && p !== "N/A")
      .join("|");
  };

  const handleCopyAllAccounts = () => {
    if (!purchasedResult || purchasedResult.accounts.length === 0) return;
    const text = purchasedResult.accounts.map(formatAccountLine).join("\n");
    navigator.clipboard.writeText(text);
    toast.success(`Đã sao chép ${purchasedResult.accounts.length} tài khoản`);
  };

  const handleCopySingleLine = (line: string, index: number) => {
    navigator.clipboard.writeText(line);
    setCopiedLineIndex(index);
    toast.success("Đã sao chép tài khoản");
    setTimeout(() => setCopiedLineIndex(null), 1500);
  };

  const handleDownloadTxt = () => {
    if (!purchasedResult || purchasedResult.accounts.length === 0) return;
    const content = `\ufeff${purchasedResult.accounts.map(formatAccountLine).join("\n")}`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const shortCode = purchasedResult.orderId.slice(-8).toUpperCase();
    link.href = url;
    link.download = `don-hang-${shortCode}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Đã tải xuống don-hang-${shortCode}.txt`);
  };

  const handleConfirmPurchase = async () => {
    if (!selectedProductId || !selectedProduct) return;

    if (!user) {
      setError("Vui lòng đăng nhập để mua tài khoản.");
      return;
    }

    if (quantity < 1) {
      setError("Số lượng mua tối thiểu là 1.");
      return;
    }

    const totalPrice = selectedProduct.price * quantity;
    if (user.balance < totalPrice) {
      const needMore = totalPrice - user.balance;
      setError(
        `Số dư không đủ. Cần nạp thêm ${needMore.toLocaleString("vi-VN")} đ.`
      );
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId,
          quantity,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Không thể xử lý đơn hàng. Vui lòng thử lại.");
        return;
      }

      toast.success(`Thanh toán thành công ${quantity} tài khoản`);

      if (revalidateAuth) {
        await revalidateAuth();
      }

      onBuy(selectedProductId, quantity);

      if (data.data && data.data.orderId) {
        setPurchasedResult({
          orderId: data.data.orderId,
          status: data.data.status,
          quantity: data.data.quantity || quantity,
          totalPrice: data.data.totalPrice || totalPrice,
          productTitle: selectedProduct.title,
          accounts: data.data.accounts || [],
        });
      } else {
        setIsModalOpen(false);
      }
    } catch (err: any) {
      setError(err.message || "Lỗi kết nối máy chủ, vui lòng thử lại.");
    } finally {
      setIsLoading(false);
    }
  };

  if (products.length === 0) return null;

  const currentTotalPrice = (selectedProduct?.price || 0) * quantity;
  const deficitAmount = user ? Math.max(0, currentTotalPrice - user.balance) : 0;
  const isInsufficientBalance = !!user && deficitAmount > 0;

  const renderStockBadge = (product: Product) => {
    if (product.status === "available" && product.quantity > 0) {
      return (
        <Badge variant="success" className="font-mono tabular-nums">
          {product.quantity.toLocaleString("vi-VN")}
        </Badge>
      );
    }
    if (product.status === "available") {
      return <Badge variant="info">Sẵn hàng</Badge>;
    }
    return <Badge variant="secondary">Hết hàng</Badge>;
  };

  return (
    <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
      {/* Group Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
        <h2 className="text-sm font-semibold text-[#0F172A]">{title}</h2>
        <span className="font-mono text-xs text-[#64748B] tabular-nums">
          {products.length} mặt hàng
        </span>
      </div>

      {/* Desktop High-Density Table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[54%]">Sản phẩm</TableHead>
              <TableHead className="w-[14%] text-center">Tồn kho</TableHead>
              <TableHead className="w-[16%] text-right">Đơn giá</TableHead>
              <TableHead className="w-[16%] text-right">Mua hàng</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => {
              const platformMeta = PLATFORM_BADGES[product.platform] || {
                label: product.platform,
                className: "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]",
              };
              const isSoldOut = product.status !== "available";

              return (
                <TableRow
                  key={product._id}
                  className={isSoldOut ? "opacity-65" : undefined}
                >
                  <TableCell className="py-3">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${platformMeta.className}`}
                      >
                        {platformMeta.label}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0F172A] leading-snug">
                          {product.title}
                        </p>
                        {product.description && (
                          <p className="mt-0.5 text-xs text-[#475569] line-clamp-1">
                            {product.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="py-3 text-center">
                    {renderStockBadge(product)}
                  </TableCell>

                  <TableCell className="py-3 text-right">
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                      {product.price.toLocaleString("vi-VN")} đ
                    </span>
                  </TableCell>

                  <TableCell className="py-3 text-right">
                    {product.status === "available" ? (
                      <Button
                        size="sm"
                        onClick={() => handleBuyClick(product._id)}
                      >
                        <ShoppingCart className="size-3.5" strokeWidth={1.75} />
                        Mua ngay
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" disabled>
                        Hết hàng
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Scannable Compact Rows */}
      <div className="divide-y divide-[#E2E8F0] md:hidden">
        {products.map((product) => {
          const platformMeta = PLATFORM_BADGES[product.platform] || {
            label: product.platform,
            className: "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]",
          };
          const isSoldOut = product.status !== "available";

          return (
            <div
              key={product._id}
              className={`p-3.5 space-y-2.5 ${isSoldOut ? "opacity-65" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${platformMeta.className}`}
                    >
                      {platformMeta.label}
                    </span>
                    {renderStockBadge(product)}
                  </div>
                  <p className="text-sm font-medium text-[#0F172A] leading-snug">
                    {product.title}
                  </p>
                  {product.description && (
                    <p className="text-xs text-[#475569] line-clamp-2">
                      {product.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <span className="block text-[11px] text-[#64748B]">Đơn giá</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#0F172A]">
                    {product.price.toLocaleString("vi-VN")} đ
                  </span>
                </div>

                {product.status === "available" ? (
                  <Button size="sm" onClick={() => handleBuyClick(product._id)}>
                    <ShoppingCart className="size-3.5" strokeWidth={1.75} />
                    Mua ngay
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" disabled>
                    Hết hàng
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Purchase & Instant Delivery Dialog */}
      <Dialog open={isModalOpen} onOpenChange={handleCloseModal}>
        <DialogContent className="sm:max-w-md">
          {purchasedResult ? (
            <div className="space-y-4">
              <DialogHeader>
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                    <CheckCircle2 className="size-4" strokeWidth={1.75} />
                  </div>
                  <div>
                    <DialogTitle>Giao dịch hoàn tất</DialogTitle>
                    <DialogDescription>
                      Mã đơn{" "}
                      <span className="font-mono font-medium text-[#0F172A]">
                        #{purchasedResult.orderId.slice(-8).toUpperCase()}
                      </span>{" "}
                      • {purchasedResult.quantity} tài khoản (
                      <span className="font-mono tabular-nums">
                        {purchasedResult.totalPrice.toLocaleString("vi-VN")} đ
                      </span>
                      )
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {purchasedResult.accounts.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#475569]">
                      Dữ liệu tài khoản xuất kho
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyAllAccounts}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] hover:underline"
                      >
                        <Copy className="size-3.5" strokeWidth={1.75} />
                        Sao chép tất cả
                      </button>
                      <span className="text-[#CBD5E1]">•</span>
                      <button
                        type="button"
                        onClick={handleDownloadTxt}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F172A] hover:underline"
                      >
                        <Download className="size-3.5" strokeWidth={1.75} />
                        Tải .TXT
                      </button>
                    </div>
                  </div>

                  <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-800 bg-[#0F172A] p-2.5 font-mono text-xs text-slate-100 space-y-1.5 scrollbar-thin">
                    {purchasedResult.accounts.map((acc, idx) => {
                      const line = formatAccountLine(acc);
                      const isCopied = copiedLineIndex === idx;
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded bg-slate-800/70 px-2.5 py-1.5"
                        >
                          <span className="break-all leading-relaxed">{line}</span>
                          <button
                            type="button"
                            onClick={() => handleCopySingleLine(line, idx)}
                            className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
                            title="Sao chép dòng này"
                          >
                            {isCopied ? (
                              <Check className="size-3.5 text-emerald-400" strokeWidth={2} />
                            ) : (
                              <Copy className="size-3.5" strokeWidth={1.75} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#B45309] leading-relaxed">
                  Đơn hàng đã được ghi nhận và đang đồng bộ dữ liệu bàn giao. Bạn có thể kiểm tra trực tiếp trong mục Lịch sử đơn hàng.
                </div>
              )}

              <DialogFooter className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCloseModal(false)}
                >
                  Đóng
                </Button>
                <Button asChild>
                  <Link
                    href={`/history/${purchasedResult.orderId}`}
                    onClick={() => handleCloseModal(false)}
                  >
                    Xem chi tiết đơn
                    <ExternalLink className="size-3.5" strokeWidth={1.75} />
                  </Link>
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle>Xác nhận mua tài khoản</DialogTitle>
                <DialogDescription className="text-[#0F172A] font-medium pt-0.5">
                  {selectedProduct?.title}
                </DialogDescription>
                {selectedProduct?.description && (
                  <p className="text-xs text-[#475569]">{selectedProduct.description}</p>
                )}
              </DialogHeader>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#DC2626]">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
                  <span>{error}</span>
                </div>
              )}

              {/* Quantity Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#475569]">
                    Số lượng cần mua
                  </label>
                  {selectedProduct && selectedProduct.quantity > 0 && (
                    <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      Tối đa: {selectedProduct.quantity.toLocaleString("vi-VN")}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(clampQuantity(quantity - 1))}
                    disabled={quantity <= 1 || isLoading}
                    aria-label="Giảm số lượng"
                  >
                    <Minus className="size-4" strokeWidth={1.75} />
                  </Button>
                  <Input
                    type="number"
                    min={1}
                    max={maxLocalQuantity}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(clampQuantity(parseInt(e.target.value, 10) || 1))
                    }
                    disabled={isLoading}
                    className="text-center text-base font-semibold"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(clampQuantity(quantity + 1))}
                    disabled={quantity >= maxLocalQuantity || isLoading}
                    aria-label="Tăng số lượng"
                  >
                    <Plus className="size-4" strokeWidth={1.75} />
                  </Button>
                </div>

                {/* Quick Quantity Chips */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {PRESET_QUANTITIES.filter((q) => q <= maxLocalQuantity).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={isLoading}
                      onClick={() => setQuantity(preset)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                        quantity === preset
                          ? "border-[#059669] bg-[#ECFDF5] font-semibold text-[#059669]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Breakdown */}
              {selectedProduct && (
                <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
                  <div className="flex items-center justify-between text-[#475569]">
                    <span>Đơn giá</span>
                    <span className="font-mono font-medium tabular-nums text-[#0F172A]">
                      {selectedProduct.price.toLocaleString("vi-VN")} đ
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#475569]">
                    <span>Số lượng</span>
                    <span className="font-mono font-medium tabular-nums text-[#0F172A]">
                      × {quantity.toLocaleString("vi-VN")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2">
                    <span className="font-medium text-[#0F172A]">Tổng thanh toán</span>
                    <span className="font-mono text-base font-bold tabular-nums text-[#059669]">
                      {currentTotalPrice.toLocaleString("vi-VN")} đ
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2">
                    <span className="text-[#475569]">Số dư ví hiện tại</span>
                    {user ? (
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          isInsufficientBalance ? "text-[#DC2626]" : "text-[#0F172A]"
                        }`}
                      >
                        {user.balance.toLocaleString("vi-VN")} đ
                      </span>
                    ) : (
                      <Link
                        href="/auth/login?redirect=/"
                        className="font-medium text-[#059669] hover:underline"
                      >
                        Chưa đăng nhập
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {isInsufficientBalance && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#B45309]">
                  <span>
                    Thiếu{" "}
                    <strong className="font-mono tabular-nums">
                      {deficitAmount.toLocaleString("vi-VN")} đ
                    </strong>{" "}
                    trong ví để hoàn tất đơn này.
                  </span>
                </div>
              )}

              <DialogFooter className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isLoading}
                  onClick={() => handleCloseModal(false)}
                >
                  Hủy
                </Button>

                {!user ? (
                  <Button asChild>
                    <Link href="/auth/login?redirect=/">Đăng nhập để mua</Link>
                  </Button>
                ) : isInsufficientBalance ? (
                  <Button asChild>
                    <Link href="/deposit" onClick={() => handleCloseModal(false)}>
                      <Wallet className="size-3.5" strokeWidth={1.75} />
                      Nạp thêm tiền
                    </Link>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    loading={isLoading}
                    onClick={handleConfirmPurchase}
                  >
                    Thanh toán & Nhận tài khoản
                  </Button>
                )}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
