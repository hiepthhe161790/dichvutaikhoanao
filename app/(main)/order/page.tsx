"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/lib/components/ProtectedRoute";
import { useAuthContext } from "@/lib/context/AuthContext";
import { toast } from "sonner";
import {
  ShoppingBag,
  Plus,
  Trash2,
  ListOrdered,
  Send,
  MapPin,
  AlertCircle,
  Wallet,
  Clock,
  Server,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Badge } from "@/app/components/ui/badge";
import { Skeleton } from "@/app/components/ui/skeleton";
import { EmptyState } from "@/app/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { serviceOrderAPI } from "@/lib/service-order-client";
import ServiceOrderList from "./components/ServiceOrderList";

interface ServicePricing {
  _id: string;
  serviceType: string;
  serviceName: string;
  platform: string;
  basePrice: number;
  minQuantity: number;
  maxQuantity?: number;
  servers: Array<{
    id: string;
    name: string;
    priceMultiplier: number;
    estimatedTime: string;
    isActive: boolean;
  }>;
  qualityOptions: Array<{
    id: string;
    name: string;
    priceMultiplier: number;
    isActive: boolean;
  }>;
  regions: Array<{
    id: string;
    name: string;
    isActive: boolean;
  }>;
  isActive: boolean;
}

interface ServiceType {
  id: string;
  name: string;
  platform: string;
  basePrice: number;
  minQuantity: number;
}

const regions = [
  { id: "vn", name: "Việt Nam" },
  { id: "global", name: "Toàn cầu (Global)" },
  { id: "asia", name: "Châu Á" },
  { id: "us", name: "Hoa Kỳ" },
  { id: "eu", name: "Châu Âu" },
];

const provinces = [
  "Hà Nội", "TP. Hồ Chí Minh", "Đà Nẵng", "Hải Phòng", "Cần Thơ",
  "An Giang", "Bà Rịa - Vũng Tàu", "Bắc Giang", "Bắc Kạn", "Bạc Liêu",
  "Bắc Ninh", "Bến Tre", "Bình Định", "Bình Dương", "Bình Phước",
  "Bình Thuận", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Đắk Nông",
  "Điện Biên", "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Giang",
  "Hà Nam", "Hà Tĩnh", "Hải Dương", "Hậu Giang", "Hòa Bình",
  "Hưng Yên", "Khánh Hòa", "Kiên Giang", "Kon Tum", "Lai Châu",
  "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Long An", "Nam Định",
  "Nghệ An", "Ninh Bình", "Ninh Thuận", "Phú Thọ", "Quảng Bình",
  "Quảng Nam", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sóc Trăng",
  "Sơn La", "Tây Ninh", "Thái Bình", "Thái Nguyên", "Thanh Hóa",
  "Thừa Thiên Huế", "Tiền Giang", "Trà Vinh", "Tuyên Quang", "Vĩnh Long",
  "Vĩnh Phúc", "Yên Bái",
];

function OrderPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshBalance } = useAuthContext();
  const activeTab = searchParams.get("tab") || "order";
  const initialView = searchParams.get("view") === "list" ? "list" : "create";
  const [viewMode, setViewMode] = useState<"create" | "list">(initialView);

  const [serviceTypes, setServiceTypes] = useState<ServiceType[]>([]);
  const [servers, setServers] = useState<
    Array<{ id: string; name: string; priceMultiplier: number; estimatedTime: string }>
  >([]);
  const [qualityOptions, setQualityOptions] = useState<
    Array<{ id: string; name: string; priceMultiplier: number }>
  >([]);
  const [loadingPricing, setLoadingPricing] = useState(true);

  const [serviceType, setServiceType] = useState("");
  const [server, setServer] = useState("");
  const [region, setRegion] = useState("");
  const [quality, setQuality] = useState("standard");
  const [productLinks, setProductLinks] = useState([{ id: 1, url: "", quantity: "" }]);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [userBalance, setUserBalance] = useState<number | null>(null);

  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [ward, setWard] = useState("");

  useEffect(() => {
    const view = searchParams.get("view") === "list" ? "list" : "create";
    setViewMode(view);
  }, [searchParams]);

  const fetchUserBalance = async () => {
    try {
      const res = await fetch("/api/user/profile");
      const result = await res.json();
      if (res.ok && result.success) {
        setUserBalance(result.data.balance);
      }
    } catch (err) {
      console.error("Failed to fetch user balance:", err);
    }
  };

  useEffect(() => {
    fetchPricingData();
  }, []);

  useEffect(() => {
    if (!serviceType) {
      setServers([]);
      setQualityOptions([]);
      setServer("");
      setQuality("standard");
      return;
    }

    const pricingData = (window as any).__pricingData || [];
    const selectedPricing = pricingData.find((p: ServicePricing) => p.serviceType === serviceType);

    if (selectedPricing) {
      if (selectedPricing.servers && selectedPricing.servers.length > 0) {
        const serverList = selectedPricing.servers
          .filter((s: any) => s.isActive)
          .map((s: any) => ({
            id: s.id,
            name: s.name,
            priceMultiplier: s.priceMultiplier,
            estimatedTime: s.estimatedTime,
          }));
        setServers(serverList);
        if (serverList.length > 0) {
          setServer(serverList[0].id);
        }
      } else {
        setServers([]);
        setServer("");
      }

      if (selectedPricing.qualityOptions && selectedPricing.qualityOptions.length > 0) {
        const qualityList = selectedPricing.qualityOptions
          .filter((q: any) => q.isActive)
          .map((q: any) => ({
            id: q.id,
            name: q.name,
            priceMultiplier: q.priceMultiplier,
          }));
        setQualityOptions(qualityList);
        const qualityExists = qualityList.some((q: any) => q.id === quality);
        if (!qualityExists) {
          setQuality(
            qualityList.find((q: any) => q.id === "standard")?.id ||
              qualityList[0]?.id ||
              "standard"
          );
        }
      } else {
        setQualityOptions([]);
        setQuality("standard");
      }
    }
  }, [serviceType]);

  const fetchPricingData = async () => {
    try {
      setLoadingPricing(true);
      const response = await fetch("/api/service-pricing");
      const data = await response.json();

      if (data.success && data.data) {
        const services: ServiceType[] = data.data.map((pricing: ServicePricing) => ({
          id: pricing.serviceType,
          name:
            pricing.serviceName ||
            `${pricing.platform.toUpperCase()} - ${pricing.serviceType
              .split("-")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ")}`,
          platform: pricing.platform,
          basePrice: pricing.basePrice,
          minQuantity: pricing.minQuantity,
        }));
        setServiceTypes(services);
        (window as any).__pricingData = data.data;
      }
    } catch (error) {
      console.error("Failed to fetch pricing data:", error);
      toast.error("Không thể tải bảng giá dịch vụ");
    } finally {
      setLoadingPricing(false);
    }
  };

  const requiresShipping = serviceType.includes("order");

  const filteredServiceTypes = useMemo(() => {
    return serviceTypes.filter((service) => {
      const isShippingService = service.id.includes("order");
      return activeTab === "order" ? isShippingService : !isShippingService;
    });
  }, [serviceTypes, activeTab]);

  useEffect(() => {
    if (filteredServiceTypes.length > 0) {
      const currentInFiltered = filteredServiceTypes.some((s) => s.id === serviceType);
      if (!currentInFiltered) {
        setServiceType(filteredServiceTypes[0].id);
      }
    } else {
      setServiceType("");
    }
  }, [filteredServiceTypes, serviceType]);

  const calculateTotal = () => {
    if (!serviceType || !server || productLinks.length === 0) return 0;

    const selectedService = serviceTypes.find((s) => s.id === serviceType);
    const selectedServer = servers.find((s) => s.id === server);
    const selectedQuality = qualityOptions.find((q) => q.id === quality);

    const basePrice = selectedService?.basePrice || 50;
    const serverMultiplier = selectedServer?.priceMultiplier || 1;
    const qualityMultiplier = selectedQuality?.priceMultiplier || 1;

    return productLinks.reduce((sum, link) => {
      const qty = parseInt(link.quantity) || 0;
      return sum + qty * basePrice * serverMultiplier * qualityMultiplier;
    }, 0);
  };

  const getPriceBreakdown = () => {
    if (!serviceType || !server || productLinks.length === 0) return null;

    const selectedService = serviceTypes.find((s) => s.id === serviceType);
    const selectedServer = servers.find((s) => s.id === server);
    const selectedQuality = qualityOptions.find((q) => q.id === quality);

    const basePrice = selectedService?.basePrice || 50;
    const serverMultiplier = selectedServer?.priceMultiplier || 1;
    const qualityMultiplier = selectedQuality?.priceMultiplier || 1;

    const totalQuantity = productLinks.reduce(
      (sum, link) => sum + (parseInt(link.quantity) || 0),
      0
    );
    const subtotal = totalQuantity * basePrice;
    const serverFee = subtotal * (serverMultiplier - 1);
    const qualityFee = (subtotal + serverFee) * (qualityMultiplier - 1);
    const total = subtotal + serverFee + qualityFee;

    return {
      totalQuantity,
      basePrice,
      subtotal,
      serverMultiplier,
      serverFee,
      qualityMultiplier,
      qualityFee,
      total,
    };
  };

  const handleAddLink = () => {
    setProductLinks([...productLinks, { id: Date.now(), url: "", quantity: "" }]);
  };

  const handleRemoveLink = (id: number) => {
    if (productLinks.length > 1) {
      setProductLinks(productLinks.filter((link) => link.id !== id));
    }
  };

  const handleLinkChange = (id: number, field: "url" | "quantity", value: string) => {
    setProductLinks(
      productLinks.map((link) => (link.id === id ? { ...link, [field]: value } : link))
    );
  };

  const handleSubmitOrder = async () => {
    if (!serviceType) {
      toast.error("Vui lòng chọn loại dịch vụ");
      return;
    }
    if (!server) {
      toast.error("Vui lòng chọn máy chủ");
      return;
    }
    if (productLinks.some((link) => !link.url || !link.quantity)) {
      toast.error("Vui lòng điền đầy đủ đường dẫn và số lượng");
      return;
    }

    const selectedService = serviceTypes.find((s) => s.id === serviceType);
    const minQty = selectedService?.minQuantity || 100;
    const hasInvalidMinQuantity = productLinks.some(
      (link) => parseInt(link.quantity) < minQty
    );
    if (hasInvalidMinQuantity) {
      toast.error(`Số lượng tối thiểu là ${minQty.toLocaleString("vi-VN")} cho mỗi link`);
      return;
    }

    const pricingData = (window as any).__pricingData || [];
    const selectedPricing = pricingData.find(
      (p: ServicePricing) => p.serviceType === serviceType
    );
    const maxQty = selectedPricing?.maxQuantity;
    if (maxQty && productLinks.some((link) => parseInt(link.quantity) > maxQty)) {
      toast.error(`Số lượng tối đa là ${maxQty.toLocaleString("vi-VN")} cho mỗi link`);
      return;
    }

    if (requiresShipping) {
      if (!fullName || !phoneNumber || !address || !province) {
        toast.error("Vui lòng điền đầy đủ thông tin nhận hàng");
        return;
      }
      if (phoneNumber.length < 10) {
        toast.error("Số điện thoại không hợp lệ");
        return;
      }
    }

    await fetchUserBalance();
    setIsConfirmModalOpen(true);
  };

  const executeSubmitOrder = async () => {
    setIsSubmitting(true);
    setIsConfirmModalOpen(false);

    try {
      const orderData = {
        serviceType,
        server,
        region: region || undefined,
        quality: quality || "standard",
        productLinks: productLinks.map((link) => ({
          url: link.url,
          quantity: parseInt(link.quantity),
        })),
        shippingInfo: requiresShipping
          ? {
              fullName,
              phoneNumber,
              address,
              province,
              district,
              ward,
            }
          : undefined,
        note: note || undefined,
      };

      const response = await serviceOrderAPI.createServiceOrder(orderData);
      const selectedService = serviceTypes.find((s) => s.id === serviceType);
      const selectedServerObj = servers.find((s) => s.id === server);

      toast.success("Đặt đơn dịch vụ thành công", {
        description: `${selectedService?.name} (${selectedServerObj?.name}) — ${response.data.order.totalPrice.toLocaleString("vi-VN")}đ`,
        duration: 5000,
      });

      try {
        await refreshBalance();
      } catch {}

      setServiceType("");
      setServer("");
      setRegion("");
      setQuality("standard");
      setProductLinks([{ id: 1, url: "", quantity: "" }]);
      setNote("");

      setTimeout(() => setViewMode("list"), 800);
    } catch (error: any) {
      console.error("Submit order error:", error);
      toast.error(error.message || "Đặt đơn thất bại", {
        description: "Vui lòng kiểm tra lại thông tin hoặc số dư ví.",
        duration: 5000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const total = calculateTotal();
  const selectedServer = servers.find((s) => s.id === server);
  const selectedServiceObj = serviceTypes.find((s) => s.id === serviceType);
  const priceBreakdown = getPriceBreakdown();

  const switchTab = (nextTab: "order" | "buff") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", nextTab);
    params.set("view", "create");
    router.push(`/order?${params.toString()}`);
  };

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        {/* Page Header & Segmented Controls */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-[#0F172A]">
                {activeTab === "order" ? "Đặt đơn hộ sàn TMĐT" : "Tăng tương tác mạng xã hội"}
              </h1>
              <Badge variant="secondary">
                {activeTab === "order" ? "Shopee / Lazada" : "TikTok / Facebook / Shopee"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              {activeTab === "order"
                ? "Tạo đơn đặt hộ kèm địa chỉ nhận hàng và theo dõi tiến trình xử lý."
                : "Tăng lượt theo dõi, lượt thích và lượt xem tự động theo máy chủ đã chọn."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
              <button
                type="button"
                onClick={() => switchTab("order")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === "order"
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                Đặt đơn hộ
              </button>
              <button
                type="button"
                onClick={() => switchTab("buff")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === "buff"
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                Tăng tương tác
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("create")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "create"
                    ? "bg-[#059669] text-white"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
                Tạo đơn mới
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "list"
                    ? "bg-[#059669] text-white"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                <ListOrdered className="h-3.5 w-3.5" strokeWidth={1.75} />
                Đơn đã đặt
              </button>
            </div>
          </div>
        </div>

        {viewMode === "create" ? (
          loadingPricing ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <Skeleton className="h-5 w-48" />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            </div>
          ) : filteredServiceTypes.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Chưa có gói dịch vụ khả dụng"
              description="Nhóm dịch vụ này hiện chưa mở cấu hình bảng giá. Bạn có thể chuyển sang nhóm dịch vụ còn lại hoặc xem danh sách đơn đã đặt."
              action={
                <Button
                  variant="outline"
                  onClick={() => switchTab(activeTab === "order" ? "buff" : "order")}
                >
                  Chuyển sang {activeTab === "order" ? "Tăng tương tác" : "Đặt đơn hộ"}
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
              {/* Left Column: Order Form */}
              <div className="lg:col-span-2 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div className="space-y-1.5 md:col-span-7">
                    <Label htmlFor="service-type" className="text-xs font-semibold text-[#0F172A]">
                      Gói dịch vụ <span className="text-red-600">*</span>
                    </Label>
                    <Select value={serviceType} onValueChange={setServiceType}>
                      <SelectTrigger id="service-type" className="w-full">
                        <SelectValue placeholder="Chọn gói dịch vụ" />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredServiceTypes.map((service) => (
                          <SelectItem key={service.id} value={service.id}>
                            {service.name} — {service.basePrice.toLocaleString("vi-VN")}đ/đv
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 md:col-span-5">
                    <Label htmlFor="server" className="text-xs font-semibold text-[#0F172A]">
                      Máy chủ xử lý <span className="text-red-600">*</span>
                    </Label>
                    <Select value={server} onValueChange={setServer}>
                      <SelectTrigger id="server" className="w-full">
                        <SelectValue placeholder="Chọn máy chủ" />
                      </SelectTrigger>
                      <SelectContent>
                        {servers.map((srv) => (
                          <SelectItem key={srv.id} value={srv.id}>
                            {srv.name} ({srv.estimatedTime})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Links Input Section */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-[#0F172A]">
                      Danh sách đường dẫn & số lượng <span className="text-red-600">*</span>
                    </Label>
                    <span className="text-xs text-[#475569] font-mono tabular-nums">
                      Tối thiểu: {(selectedServiceObj?.minQuantity || 100).toLocaleString("vi-VN")} đv/link
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {productLinks.map((link, index) => (
                      <div
                        key={link.id}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#0F172A] font-mono tabular-nums">
                            Link #{index + 1}
                          </span>
                          {productLinks.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLink(link.id)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                              Xóa
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                          <div className="sm:col-span-3">
                            <Input
                              id={`url-${link.id}`}
                              type="url"
                              placeholder="https://..."
                              value={link.url}
                              onChange={(e) => handleLinkChange(link.id, "url", e.target.value)}
                              required
                            />
                          </div>
                          <div className="sm:col-span-1">
                            <Input
                              id={`qty-${link.id}`}
                              type="number"
                              placeholder={String(selectedServiceObj?.minQuantity || 100)}
                              min={selectedServiceObj?.minQuantity || 100}
                              value={link.quantity}
                              onChange={(e) =>
                                handleLinkChange(link.id, "quantity", e.target.value)
                              }
                              required
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddLink}
                    className="w-full border-dashed"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.75} />
                    Thêm đường dẫn khác
                  </Button>
                </div>

                {/* Shipping Information */}
                {requiresShipping && (
                  <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        Thông tin nhận hàng
                      </h3>
                      <Badge variant="warning">Bắt buộc với đặt đơn hộ</Badge>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="fullname" className="text-xs font-medium text-[#475569]">
                          Họ và tên người nhận <span className="text-red-600">*</span>
                        </Label>
                        <Input
                          id="fullname"
                          type="text"
                          placeholder="Nguyễn Văn A"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="phone" className="text-xs font-medium text-[#475569]">
                          Số điện thoại <span className="text-red-600">*</span>
                        </Label>
                        <Input
                          id="phone"
                          type="tel"
                          placeholder="098xxxxxxx"
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          className="font-mono tabular-nums"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="province" className="text-xs font-medium text-[#475569]">
                          Tỉnh / Thành phố <span className="text-red-600">*</span>
                        </Label>
                        <Select value={province} onValueChange={setProvince}>
                          <SelectTrigger id="province">
                            <SelectValue placeholder="Chọn Tỉnh/Thành phố" />
                          </SelectTrigger>
                          <SelectContent>
                            {provinces.map((prov) => (
                              <SelectItem key={prov} value={prov}>
                                {prov}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="district" className="text-xs font-medium text-[#475569]">
                          Quận / Huyện
                        </Label>
                        <Input
                          id="district"
                          type="text"
                          placeholder="Nhập Quận/Huyện"
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="ward" className="text-xs font-medium text-[#475569]">
                          Phường / Xã
                        </Label>
                        <Input
                          id="ward"
                          type="text"
                          placeholder="Nhập Phường/Xã"
                          value={ward}
                          onChange={(e) => setWard(e.target.value)}
                        />
                      </div>

                      <div className="space-y-1.5 md:col-span-2">
                        <Label htmlFor="address" className="text-xs font-medium text-[#475569]">
                          Địa chỉ chi tiết <span className="text-red-600">*</span>
                        </Label>
                        <Input
                          id="address"
                          type="text"
                          placeholder="Số nhà, tên đường..."
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Region & Quality */}
                <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="region" className="text-xs font-medium text-[#475569]">
                      Khu vực / Nguồn tài khoản
                    </Label>
                    <Select value={region} onValueChange={setRegion}>
                      <SelectTrigger id="region">
                        <SelectValue placeholder="Mặc định theo máy chủ" />
                      </SelectTrigger>
                      <SelectContent>
                        {regions.map((reg) => (
                          <SelectItem key={reg.id} value={reg.id}>
                            {reg.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="quality" className="text-xs font-medium text-[#475569]">
                      Phân loại chất lượng
                    </Label>
                    <Select value={quality} onValueChange={setQuality}>
                      <SelectTrigger id="quality">
                        <SelectValue placeholder="Tiêu chuẩn" />
                      </SelectTrigger>
                      <SelectContent>
                        {qualityOptions.length > 0 ? (
                          qualityOptions.map((qual) => (
                            <SelectItem key={qual.id} value={qual.id}>
                              {qual.name}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem value="standard">Tiêu chuẩn</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Note */}
                <div className="space-y-1.5">
                  <Label htmlFor="note" className="text-xs font-medium text-[#475569]">
                    Ghi chú vận hành (không bắt buộc)
                  </Label>
                  <textarea
                    id="note"
                    rows={2}
                    placeholder="Ghi chú thêm cho đội xử lý đơn..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20 resize-none"
                  />
                </div>
              </div>

              {/* Right Column: Live Summary & Rules */}
              <div className="space-y-4 lg:sticky lg:top-20">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <h2 className="text-sm font-bold text-[#0F172A]">Tạm tính chi phí</h2>
                    <span className="font-mono text-xs text-[#475569] tabular-nums">
                      {(priceBreakdown?.totalQuantity || 0).toLocaleString("vi-VN")} đơn vị
                    </span>
                  </div>

                  {priceBreakdown ? (
                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">Đơn giá gốc</span>
                        <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                          {priceBreakdown.basePrice.toLocaleString("vi-VN")}đ/đv
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#475569]">Tạm tính</span>
                        <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                          {priceBreakdown.subtotal.toLocaleString("vi-VN")}đ
                        </span>
                      </div>
                      {priceBreakdown.serverMultiplier !== 1 && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#475569]">
                            Hệ số máy chủ (×{priceBreakdown.serverMultiplier})
                          </span>
                          <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                            +{priceBreakdown.serverFee.toLocaleString("vi-VN")}đ
                          </span>
                        </div>
                      )}
                      {priceBreakdown.qualityMultiplier !== 1 && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#475569]">
                            Hệ số chất lượng (×{priceBreakdown.qualityMultiplier})
                          </span>
                          <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                            +{priceBreakdown.qualityFee.toLocaleString("vi-VN")}đ
                          </span>
                        </div>
                      )}

                      {selectedServer && (
                        <div className="border-t border-[#E2E8F0] pt-2.5 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 text-[#475569]">
                              <Server className="h-3.5 w-3.5" strokeWidth={1.75} />
                              Máy chủ
                            </span>
                            <span className="font-medium text-[#0F172A]">{selectedServer.name}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 text-[#475569]">
                              <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                              Thời gian dự kiến
                            </span>
                            <span className="font-medium text-[#0F172A]">
                              {selectedServer.estimatedTime}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="flex items-baseline justify-between border-t border-[#E2E8F0] pt-3">
                        <span className="text-sm font-semibold text-[#0F172A]">Tổng thanh toán</span>
                        <span className="font-mono text-xl font-bold text-[#059669] tabular-nums">
                          {priceBreakdown.total.toLocaleString("vi-VN")}đ
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#475569]">
                      Chọn gói dịch vụ, máy chủ và nhập số lượng để xem chi phí chi tiết.
                    </p>
                  )}

                  <Button
                    onClick={handleSubmitOrder}
                    loading={isSubmitting}
                    disabled={isSubmitting}
                    className="w-full"
                    size="lg"
                  >
                    Xác nhận tạo đơn
                  </Button>
                </div>

                {/* Operational Rules */}
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#B45309]">
                    <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    Quy định xử lý đơn dịch vụ
                  </div>
                  <ul className="space-y-1 text-xs text-[#92400E] list-disc pl-4 leading-relaxed">
                    <li>Kiểm tra kỹ đường dẫn công khai (không để chế độ riêng tư).</li>
                    <li>Hệ thống tự động tiếp nhận và xử lý trong 2–24 giờ tùy máy chủ.</li>
                    <li>Đơn đã chuyển sang trạng thái đang xử lý không thể hủy ngang.</li>
                    <li>Bảo hành theo chính sách từng máy chủ trong 30 ngày kể từ lúc hoàn tất.</li>
                  </ul>
                </div>
              </div>
            </div>
          )
        ) : (
          <ServiceOrderList onSwitchToCreate={() => setViewMode("create")} />
        )}

        {/* Payment Confirmation Dialog */}
        <Dialog open={isConfirmModalOpen} onOpenChange={setIsConfirmModalOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Xác nhận thanh toán đơn dịch vụ</DialogTitle>
              <DialogDescription>
                Kiểm tra thông tin gói dịch vụ và số dư ví trước khi gửi lệnh.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-sm">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#475569]">Gói dịch vụ</span>
                  <span className="font-semibold text-[#0F172A] text-right">
                    {selectedServiceObj?.name}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#475569]">Máy chủ</span>
                  <span className="font-medium text-[#0F172A]">{selectedServer?.name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#475569]">Số đường dẫn</span>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                    {productLinks.length} link
                  </span>
                </div>
                {qualityOptions.length > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#475569]">Chất lượng</span>
                    <span className="font-medium text-[#0F172A]">
                      {qualityOptions.find((q) => q.id === quality)?.name || "Tiêu chuẩn"}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t border-[#E2E8F0] pt-3 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[#475569]">Số dư ví hiện tại</span>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {userBalance !== null ? `${userBalance.toLocaleString("vi-VN")}đ` : "Đang tải..."}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="font-semibold text-[#0F172A]">Tổng thanh toán</span>
                  <span className="font-mono font-bold text-[#059669] tabular-nums">
                    {total.toLocaleString("vi-VN")}đ
                  </span>
                </div>
                {userBalance !== null && (
                  <div className="flex justify-between items-center border-t border-dashed border-[#E2E8F0] pt-2">
                    <span className="text-[#475569]">Số dư còn lại</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        userBalance - total >= 0 ? "text-[#059669]" : "text-red-600"
                      }`}
                    >
                      {(userBalance - total).toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                )}
              </div>

              {userBalance !== null && userBalance < total && (
                <div className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" strokeWidth={1.75} />
                  <span>
                    Số dư ví không đủ để thanh toán đơn này. Vui lòng nạp thêm{" "}
                    <strong className="font-mono tabular-nums">
                      {(total - userBalance).toLocaleString("vi-VN")}đ
                    </strong>
                    .
                  </span>
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                variant="outline"
                onClick={() => setIsConfirmModalOpen(false)}
                disabled={isSubmitting}
              >
                Hủy
              </Button>
              {userBalance !== null && userBalance < total ? (
                <Button onClick={() => router.push("/deposit")}>
                  <Wallet className="h-4 w-4" strokeWidth={1.75} />
                  Đi nạp tiền ngay
                </Button>
              ) : (
                <Button
                  onClick={executeSubmitOrder}
                  loading={isSubmitting}
                  disabled={isSubmitting || userBalance === null}
                >
                  Thanh toán & gửi đơn
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProtectedRoute>
  );
}

export default function OrderPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <OrderPageContent />
    </Suspense>
  );
}
