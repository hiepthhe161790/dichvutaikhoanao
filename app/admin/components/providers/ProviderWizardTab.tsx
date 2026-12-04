"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";

export function ProviderWizardTab({
  providerId,
  onComplete,
  onCancel,
}: {
  providerId: string | null;
  onComplete: () => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<any>({
    name: "",
    slug: "",
    baseUrl: "",
    authType: "query_param",
    authParamName: "api_key",
    authValue: "",
    status: "testing",
    endpoints: {
      getProfile: "profile.php",
      getProducts: "products.php",
      getProduct: "product.php?product={productId}",
      buyProduct: "buy.php",
      getOrder: "order.php?order={orderId}",
    },
    buyConfig: {
      method: "GET",
      productIdParam: "id",
      quantityParam: "amount",
      couponParam: "",
      extraBodyParams: {},
    },
    responseMap: {
      successField: "status",
      successValue: "success",
      dataField: "data",
      itemFormat: "pipe_separated",
      itemFields: ["username", "password"],
    },
  });

  useEffect(() => {
    if (providerId) {
      fetchProvider();
    }
  }, [providerId]);

  const fetchProvider = async () => {
    try {
      const res = await fetch(`/api/admin/external-providers/${providerId}`);
      const data = await res.json();
      if (data.success) {
        setFormData((prev: any) => ({
          ...prev,
          ...data.data,
          endpoints: { ...prev.endpoints, ...(data.data.endpoints || {}) },
          buyConfig: { ...prev.buyConfig, ...(data.data.buyConfig || {}) },
          responseMap: { ...prev.responseMap, ...(data.data.responseMap || {}) },
        }));
      }
    } catch {
      toast.error("Không thể tải cấu hình nguồn API");
    }
  };

  const handleChange = (path: string[], value: any) => {
    setFormData((prev: any) => {
      const copy = { ...prev };
      let current = copy;
      for (let i = 0; i < path.length - 1; i++) {
        current[path[i]] = { ...(current[path[i]] || {}) };
        current = current[path[i]];
      }
      current[path[path.length - 1]] = value;
      return copy;
    });
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const url = providerId
        ? `/api/admin/external-providers/${providerId}`
        : "/api/admin/external-providers";
      const method = providerId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Đã lưu cấu hình nguồn API thành công");
        onComplete();
      } else {
        toast.error(data.error || "Không thể lưu cấu hình");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ khi lưu cấu hình");
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { num: 1, title: "Xác thực cơ bản" },
    { num: 2, title: "Đường dẫn API" },
    { num: 3, title: "Giải mã dữ liệu" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Flat Stepper */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5">
        {steps.map((s) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-medium transition-colors ${
                isCurrent
                  ? "bg-white text-[#059669] shadow-xs border border-[#E2E8F0]"
                  : isDone
                  ? "text-[#0F172A] hover:bg-white/60"
                  : "text-[#64748B] hover:bg-white/60"
              }`}
            >
              <span
                className={`flex size-5 items-center justify-center rounded-lg font-mono text-[11px] font-semibold tabular-nums ${
                  isCurrent || isDone
                    ? "bg-[#059669] text-white"
                    : "bg-[#E2E8F0] text-[#64748B]"
                }`}
              >
                {s.num}
              </span>
              <span className="truncate">{s.title}</span>
            </button>
          );
        })}
      </div>

      {/* Step Panels */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Tên nhà cung cấp
              </label>
              <Input
                type="text"
                value={formData.name}
                onChange={(e) => handleChange(["name"], e.target.value)}
                placeholder="VD: Taikhoan295"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Mã định danh (Slug)
              </label>
              <Input
                type="text"
                value={formData.slug}
                disabled={!!providerId}
                onChange={(e) => handleChange(["slug"], e.target.value)}
                placeholder="vd: taikhoan295"
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Trạng thái vận hành
              </label>
              <select
                value={formData.status}
                onChange={(e) => handleChange(["status"], e.target.value)}
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              >
                <option value="testing">Thử nghiệm (Chưa bán thật)</option>
                <option value="active">Hoạt động (Cho phép bán)</option>
                <option value="inactive">Tạm ngưng</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Base URL đối tác
            </label>
            <Input
              type="text"
              value={formData.baseUrl}
              onChange={(e) => handleChange(["baseUrl"], e.target.value)}
              placeholder="https://partner-domain.com/api/"
              className="font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Phương thức xác thực
              </label>
              <select
                value={formData.authType}
                onChange={(e) => handleChange(["authType"], e.target.value)}
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
              >
                <option value="query_param">Query Param (?api_key=...)</option>
                <option value="header_bearer">Bearer Token</option>
                <option value="header_custom">Custom Header</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Tên tham số / Header
              </label>
              <Input
                type="text"
                value={formData.authParamName}
                onChange={(e) => handleChange(["authParamName"], e.target.value)}
                placeholder="api_key"
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                API Key / Token bí mật
              </label>
              <Input
                type="password"
                value={formData.authValue}
                onChange={(e) => handleChange(["authValue"], e.target.value)}
                placeholder={
                  providerId ? "Để trống nếu giữ nguyên key cũ" : "Nhập API key..."
                }
              />
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Endpoint lấy số dư (Profile)
              </label>
              <Input
                type="text"
                value={formData.endpoints.getProfile}
                onChange={(e) =>
                  handleChange(["endpoints", "getProfile"], e.target.value)
                }
                placeholder="profile.php"
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Endpoint danh sách sản phẩm
              </label>
              <Input
                type="text"
                value={formData.endpoints.getProducts}
                onChange={(e) =>
                  handleChange(["endpoints", "getProducts"], e.target.value)
                }
                placeholder="products.php"
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-3.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Cấu hình Endpoint mua hàng
            </h4>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Đường dẫn mua (Buy Endpoint)
                </label>
                <Input
                  type="text"
                  value={formData.endpoints.buyProduct}
                  onChange={(e) =>
                    handleChange(["endpoints", "buyProduct"], e.target.value)
                  }
                  placeholder="buy.php"
                  className="font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  HTTP Method
                </label>
                <select
                  value={formData.buyConfig.method}
                  onChange={(e) =>
                    handleChange(["buyConfig", "method"], e.target.value)
                  }
                  className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 font-mono text-sm text-[#0F172A] outline-none focus:border-[#059669]"
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Tên tham số Product ID
                </label>
                <Input
                  type="text"
                  value={formData.buyConfig.productIdParam}
                  onChange={(e) =>
                    handleChange(["buyConfig", "productIdParam"], e.target.value)
                  }
                  placeholder="id"
                  className="font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                  Tên tham số Số lượng
                </label>
                <Input
                  type="text"
                  value={formData.buyConfig.quantityParam}
                  onChange={(e) =>
                    handleChange(["buyConfig", "quantityParam"], e.target.value)
                  }
                  placeholder="amount"
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Trường báo thành công (VD: status)
              </label>
              <Input
                type="text"
                value={formData.responseMap.successField}
                onChange={(e) =>
                  handleChange(["responseMap", "successField"], e.target.value)
                }
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Giá trị thành công (VD: success)
              </label>
              <Input
                type="text"
                value={formData.responseMap.successValue}
                onChange={(e) =>
                  handleChange(["responseMap", "successValue"], e.target.value)
                }
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Trường chứa danh sách tài khoản (VD: data)
              </label>
              <Input
                type="text"
                value={formData.responseMap.dataField}
                onChange={(e) =>
                  handleChange(["responseMap", "dataField"], e.target.value)
                }
                className="font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#475569]">
                Định dạng mỗi dòng trả về
              </label>
              <select
                value={formData.responseMap.itemFormat}
                onChange={(e) =>
                  handleChange(["responseMap", "itemFormat"], e.target.value)
                }
                className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
              >
                <option value="pipe_separated">Ngăn cách dấu gạch đứng (user|pass)</option>
                <option value="colon_separated">Ngăn cách dấu hai chấm (user:pass)</option>
                <option value="json_object">Object JSON {'{"username":"..."}'}</option>
                <option value="newline">Mỗi dòng 1 chuỗi</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#475569]">
              Thứ tự các cột dữ liệu (cách nhau bởi dấu phẩy)
            </label>
            <Input
              type="text"
              value={formData.responseMap.itemFields.join(", ")}
              onChange={(e) =>
                handleChange(
                  ["responseMap", "itemFields"],
                  e.target.value.split(",").map((s) => s.trim())
                )
              }
              placeholder="username, password, email"
              className="font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Bắt buộc chứa tối thiểu 2 trường &quot;username&quot; và &quot;password&quot;.
            </p>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Hủy bỏ
        </Button>

        <div className="flex items-center gap-2">
          {step > 1 && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStep(step - 1)}
            >
              Quay lại
            </Button>
          )}
          {step < 3 ? (
            <Button type="button" onClick={() => setStep(step + 1)}>
              Tiếp tục
            </Button>
          ) : (
            <Button type="button" onClick={handleSave} loading={loading}>
              Lưu & Hoàn tất
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
