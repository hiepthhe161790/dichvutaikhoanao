"use client";

import { Product } from "../data/products";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
  ShoppingCartIcon,
  FireIcon,
  CheckBadgeIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClipboardDocumentIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useAuthContext } from "@/lib/context/AuthContext";
import { toast } from "sonner";

interface ProductTableProps {
  title: string;
  products: Product[];
  onBuy: (productId: string, quantity: number) => void;
}

interface PurchasedResult {
  orderId: string;
  quantity: number;
  totalPrice: number;
  accounts: Array<{
    username?: string;
    password?: string;
    email?: string;
    emailPassword?: string;
    phone?: string;
    raw?: string;
  }>;
}

export function ProductTable({ title, products, onBuy }: ProductTableProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [purchasedResult, setPurchasedResult] = useState<PurchasedResult | null>(null);
  const [mounted, setMounted] = useState(false);
  const { user, revalidateAuth } = useAuthContext();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleBuyClick = (productId: string) => {
    setSelectedProductId(productId);
    setQuantity(1);
    setError("");
    setPurchasedResult(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setPurchasedResult(null);
    setError("");
  };

  const formatAccountLine = (acc: PurchasedResult["accounts"][number]) => {
    if (acc.raw) return acc.raw;
    return [acc.username, acc.password, acc.phone, acc.email, acc.emailPassword]
      .filter((p) => p && p !== "N/A")
      .join("|");
  };

  const handleCopyAllAccounts = () => {
    if (!purchasedResult) return;
    const text = purchasedResult.accounts.map(formatAccountLine).join("\n");
    navigator.clipboard.writeText(text);
    toast.success("Đã sao chép toàn bộ tài khoản vào bộ nhớ tạm!");
  };

  const handleConfirmPurchase = async () => {
    if (!selectedProductId) return;

    if (!user) {
      setError("Vui lòng đăng nhập để mua tài khoản.");
      return;
    }

    if (quantity < 1) {
      setError("Số lượng mua tối thiểu là 1.");
      return;
    }

    const product = products.find((p) => p._id === selectedProductId);
    const totalPrice = product?.price ? product.price * quantity : 0;

    if (user.balance < totalPrice) {
      const needMore = totalPrice - user.balance;
      setError(
        `Số dư ví không đủ. Bạn cần nạp thêm ${needMore.toLocaleString("vi-VN")} đ (Số dư hiện tại: ${user.balance.toLocaleString("vi-VN")} đ).`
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
        setError(data.error || "Không thể hoàn tất đơn hàng. Vui lòng thử lại.");
        return;
      }

      toast.success(`Mua thành công ${quantity} tài khoản!`);

      if (revalidateAuth) {
        await revalidateAuth();
      }

      onBuy(selectedProductId, quantity);

      if (data.data && data.data.orderId) {
        setPurchasedResult({
          orderId: data.data.orderId,
          quantity: data.data.quantity || quantity,
          totalPrice: data.data.totalPrice || totalPrice,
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

  const selectedProduct = products.find((p) => p._id === selectedProductId);
  const currentTotalPrice = (selectedProduct?.price || 0) * quantity;
  const isInsufficientBalance = !!user && user.balance < currentTotalPrice;

  return (
    <div className="mb-6 bg-gradient-to-br from-white to-gray-50 dark:from-slate-900 dark:to-slate-800 rounded-2xl shadow-lg border border-gray-200 dark:border-slate-700 overflow-hidden hover:shadow-2xl transition-all duration-300">
      {/* Title Bar */}
      <div className="bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a] px-6 py-4 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-pink-600/10"></div>
        <div className="relative flex items-center gap-3">
          <div className="w-1 h-6 bg-gradient-to-b from-blue-500 to-purple-500 rounded-full"></div>
          <h3 className="text-white flex items-center gap-2 font-semibold">
            {title}
            <FireIcon className="w-5 h-5 text-orange-400" />
          </h3>
          <div className="ml-auto px-3 py-1 bg-white/10 backdrop-blur-sm rounded-full text-xs text-white">
            {products.length} sản phẩm
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-slate-800 dark:to-slate-750 border-b-2 border-gray-200 dark:border-slate-700">
            <tr>
              <th className="px-6 py-4 text-left text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                Mô tả sản phẩm
              </th>
              <th className="px-6 py-4 text-center text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                Kho hàng
              </th>
              <th className="px-6 py-4 text-center text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                Đơn giá
              </th>
              <th className="px-6 py-4 text-center text-xs text-gray-600 dark:text-gray-300 uppercase tracking-wider font-bold">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-slate-700/50">
            {products.map((product, index) => (
              <tr
                key={product._id}
                className="hover:bg-gradient-to-r hover:from-blue-50/50 hover:to-purple-50/50 dark:hover:from-blue-900/10 dark:hover:to-purple-900/10 transition-all duration-300 group"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <td className="px-6 py-5">
                  <div className="flex items-start gap-3">
                    <div className="w-2 h-2 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full mt-2 group-hover:scale-150 transition-transform"></div>
                    <div className="flex-1">
                      <p className="text-gray-900 dark:text-gray-100 font-medium group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {product.title}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5 flex items-center gap-2">
                        <CheckBadgeIcon className="w-4 h-4 text-green-500 flex-shrink-0" />
                        <span>{product.description}</span>
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-5 text-center">
                  {product.status === "available" && product.quantity > 0 ? (
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/30 dark:to-emerald-900/30 rounded-xl border-2 border-green-300 dark:border-green-700 shadow-sm">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="text-green-700 dark:text-green-400 font-bold">
                        {product.quantity.toLocaleString("vi-VN")}
                      </span>
                    </div>
                  ) : product.status === "available" ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-700 dark:text-blue-300">
                      Sẵn hàng
                    </div>
                  ) : (
                    <Badge
                      variant="outline"
                      className="bg-gray-100 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 border-gray-300 dark:border-gray-600 px-4 py-2"
                    >
                      Hết hàng
                    </Badge>
                  )}
                </td>
                <td className="px-6 py-5 text-center">
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-red-500 dark:border-red-600 bg-gradient-to-br from-red-50 via-orange-50 to-red-50 dark:from-red-900/20 dark:via-orange-900/20 dark:to-red-900/20 shadow-sm">
                    <span className="text-red-600 dark:text-red-400 font-bold">
                      {product.price.toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                </td>
                <td className="px-6 py-5 text-center">
                  {product.status === "available" ? (
                    <Button
                      onClick={() => handleBuyClick(product._id)}
                      className="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white shadow-md hover:shadow-lg hover:scale-105 transition-all duration-300 rounded-xl border border-blue-400"
                      size="sm"
                    >
                      <ShoppingCartIcon className="w-4 h-4 mr-1.5" />
                      Mua ngay
                    </Button>
                  ) : (
                    <Button
                      disabled
                      variant="outline"
                      size="sm"
                      className="bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 cursor-not-allowed opacity-50"
                    >
                      Hết hàng
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal Mua Hàng / Kết Quả */}
      {isModalOpen && mounted && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-slate-700 p-6 sm:p-8 w-full max-w-md max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200">
                {purchasedResult ? (
                  /* Màn hình nhận tài khoản ngay sau khi mua */
                  <div className="space-y-5">
                    <div className="text-center">
                      <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
                        <CheckCircleIcon className="w-10 h-10" />
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                        Mua hàng thành công!
                      </h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        Đã bàn giao {purchasedResult.quantity} tài khoản ({purchasedResult.totalPrice.toLocaleString("vi-VN")} đ)
                      </p>
                    </div>

                    {purchasedResult.accounts.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                            Thông tin tài khoản vừa mua
                          </span>
                          <button
                            onClick={handleCopyAllAccounts}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <ClipboardDocumentIcon className="w-4 h-4" />
                            Sao chép tất cả
                          </button>
                        </div>
                        <div className="bg-gray-900 text-green-400 font-mono text-xs p-3.5 rounded-xl max-h-44 overflow-y-auto space-y-1.5 border border-gray-800">
                          {purchasedResult.accounts.map((acc, idx) => (
                            <div key={idx} className="break-all border-b border-gray-800 last:border-0 pb-1 last:pb-0">
                              {formatAccountLine(acc)}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                      <Button
                        onClick={handleCloseModal}
                        variant="outline"
                        className="flex-1 py-3 rounded-xl font-semibold"
                      >
                        Đóng
                      </Button>
                      <Link
                        href={`/history/${purchasedResult.orderId}`}
                        onClick={handleCloseModal}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm shadow-md transition"
                      >
                        <span>Xem chi tiết đơn</span>
                        <ArrowTopRightOnSquareIcon className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  /* Màn hình chọn số lượng & xác nhận mua */
                  <>
                    <div className="text-center mb-5">
                      <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-lg">
                        <ShoppingCartIcon className="w-7 h-7 text-white" />
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1">
                        Xác nhận mua tài khoản
                      </h2>
                      <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">
                        {selectedProduct?.title}
                      </p>
                    </div>

                    {error && (
                      <div className="mb-5 p-3.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl text-red-700 dark:text-red-400 text-sm font-medium">
                        <div className="flex items-start gap-2">
                          <ExclamationTriangleIcon className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                          <span>{error}</span>
                        </div>
                      </div>
                    )}

                    {/* Quantity Input */}
                    <div className="mb-5">
                      <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Số lượng cần mua
                      </label>
                      <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-slate-800/50 rounded-2xl border border-gray-200 dark:border-slate-700">
                        <Button
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          className="flex-shrink-0 w-11 h-11 bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-300 rounded-xl border border-gray-200 dark:border-slate-600"
                          size="sm"
                        >
                          <span className="text-xl font-bold">−</span>
                        </Button>
                        <input
                          type="number"
                          min="1"
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                          className="flex-1 min-w-0 px-3 py-2.5 border border-transparent rounded-xl bg-white dark:bg-slate-700 text-gray-900 dark:text-white text-center font-bold text-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                        <Button
                          onClick={() => setQuantity(quantity + 1)}
                          className="flex-shrink-0 w-11 h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
                          size="sm"
                        >
                          <span className="text-xl font-bold">+</span>
                        </Button>
                      </div>
                    </div>

                    {/* Price Information */}
                    {selectedProduct && (
                      <div className="mb-6 p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl border border-blue-200 dark:border-blue-800">
                        <div className="space-y-2.5 text-sm">
                          <div className="flex justify-between items-center">
                            <span className="text-gray-600 dark:text-gray-400 font-medium">Đơn giá:</span>
                            <span className="font-bold text-gray-900 dark:text-white">
                              {selectedProduct.price.toLocaleString("vi-VN")} đ
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-gray-600 dark:text-gray-400 font-medium">Tổng thanh toán:</span>
                            <span className="font-bold text-blue-600 dark:text-blue-400 text-lg">
                              {currentTotalPrice.toLocaleString("vi-VN")} đ
                            </span>
                          </div>
                          <div className="border-t border-blue-200 dark:border-blue-700 pt-2.5 mt-2.5">
                            <div className="flex justify-between items-center">
                              <span className="text-gray-600 dark:text-gray-400 font-medium">Số dư hiện tại:</span>
                              {user ? (
                                <span
                                  className={`font-bold ${
                                    !isInsufficientBalance
                                      ? "text-green-600 dark:text-green-400"
                                      : "text-red-600 dark:text-red-400"
                                  }`}
                                >
                                  {user.balance.toLocaleString("vi-VN")} đ
                                </span>
                              ) : (
                                <Link
                                  href="/auth/login"
                                  className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                                >
                                  Đăng nhập ngay
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                      <Button
                        onClick={handleCloseModal}
                        variant="outline"
                        className="flex-1 py-3 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-xl font-semibold"
                      >
                        Hủy
                      </Button>
                      {!user ? (
                        <Link
                          href="/auth/login"
                          className="flex-1 inline-flex items-center justify-center py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm shadow-lg transition"
                        >
                          Đăng nhập để mua
                        </Link>
                      ) : isInsufficientBalance ? (
                        <Link
                          href="/deposit"
                          onClick={handleCloseModal}
                          className="flex-1 inline-flex items-center justify-center py-2.5 px-4 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white rounded-xl font-semibold text-sm shadow-lg transition"
                        >
                          Nạp thêm tiền
                        </Link>
                      ) : (
                        <Button
                          onClick={handleConfirmPurchase}
                          disabled={isLoading}
                          className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-semibold shadow-lg disabled:opacity-50"
                        >
                          {isLoading ? (
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                              Đang xử lý...
                            </div>
                          ) : (
                            "Thanh toán & Nhận nick"
                          )}
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
