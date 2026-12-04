"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Code2,
  FileText,
  KeyRound,
  Server,
  CheckCircle2,
  Copy,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/button";

export default function ApiDocsPage() {
  const [activeTab, setActiveTab] = useState("overview");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://tainguyen247.io.vn";

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Đã sao chép mã nguồn");
  };

  const CodeBlock = ({ code }: { code: string; language?: string }) => (
    <div className="relative mt-2.5 mb-5 rounded-xl border border-[#1E293B] bg-[#0F172A] overflow-hidden">
      <div className="flex items-center justify-end border-b border-[#1E293B] px-3 py-1.5">
        <button
          type="button"
          onClick={() => copyToClipboard(code)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white transition-colors"
        >
          <Copy className="h-3 w-3" strokeWidth={1.75} />
          Sao chép
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs font-mono text-[#F8FAFC] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );

  const navItems = [
    { id: "overview", label: "Tổng quan", icon: FileText },
    { id: "auth", label: "Xác thực API Key", icon: KeyRound },
    { id: "endpoints", label: "Danh sách Endpoints", icon: Server },
    { id: "examples", label: "Mã nguồn mẫu", icon: Code2 },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6 md:flex-row items-start">
        {/* Left Navigation */}
        <aside className="w-full md:w-60 shrink-0 md:sticky md:top-20">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-2">
            <div className="px-2.5 py-1.5 border-b border-[#E2E8F0]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Developer API v1
              </h2>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#ECFDF5] text-[#059669] font-semibold"
                        : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8">
          {activeTab === "overview" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-[#0F172A]">Tài liệu kết nối Developer API</h1>
                <p className="mt-1 text-sm text-[#475569] leading-relaxed">
                  Tích hợp mua tài khoản tự động, kiểm tra tồn kho và đối soát trạng thái đơn hàng trực tiếp từ hệ thống đại lý của bạn.
                </p>
              </div>

              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2 text-xs text-[#065F46]">
                <div className="flex items-center gap-2 font-semibold text-[#059669]">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                  Thông tin cấu hình cơ bản
                </div>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Base URL:{" "}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[#0F172A]">
                      {baseUrl}/api/v1
                    </code>
                  </li>
                  <li>Định dạng dữ liệu: JSON chuẩn UTF-8.</li>
                  <li>
                    Khởi tạo hoặc đổi mới khóa kết nối tại trang{" "}
                    <Link href="/profile" className="font-semibold underline">
                      Hồ sơ cá nhân
                    </Link>
                    .
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-1.5 text-xs text-[#92400E]">
                <div className="flex items-center gap-2 font-semibold text-[#B45309]">
                  <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />
                  Cấu hình Connection Timeout bắt buộc
                </div>
                <p className="leading-relaxed">
                  Các đơn mua từ nguồn kho liên kết ngoài có thể mất 3–8 giây xử lý đồng bộ. Vui lòng đặt{" "}
                  <strong>HTTP Timeout tối thiểu 15–20 giây</strong> trên máy chủ đại lý để tránh ngắt kết nối sớm khi giao dịch đang hoàn tất.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">Cấu trúc phản hồi tiêu chuẩn</h3>
                <CodeBlock
                  code={`{
  "success": true,
  "data": { ... },
  "error": "Thông báo lỗi nếu success = false"
}`}
                />
              </div>
            </div>
          )}

          {activeTab === "auth" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-[#0F172A]">Xác thực API Key</h1>
                <p className="mt-1 text-sm text-[#475569]">
                  Đính kèm khóa API vào HTTP Request Header theo 1 trong 2 chuẩn sau:
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#0F172A]">
                  Cách 1: Bearer Token (Khuyên dùng)
                </h4>
                <CodeBlock code={`Authorization: Bearer <API_KEY_CUA_BAN>`} />
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#0F172A]">Cách 2: Header x-api-key</h4>
                <CodeBlock code={`x-api-key: <API_KEY_CUA_BAN>`} />
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-red-700 leading-relaxed">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>
                  <strong>Cảnh báo bảo mật:</strong> API Key có quyền trích số dư ví để mua hàng trực tiếp. Tuyệt đối chỉ lưu khóa ở tầng Backend/Server, không nhúng vào mã JavaScript phía trình duyệt.
                </span>
              </div>

              <div>
                <Button asChild variant="outline" size="sm">
                  <Link href="/profile">Quản lý API Key tại Hồ sơ cá nhân</Link>
                </Button>
              </div>
            </div>
          )}

          {activeTab === "endpoints" && (
            <div className="space-y-8">
              <h1 className="text-xl font-bold text-[#0F172A]">Danh sách Endpoints</h1>

              <div className="border-b border-[#E2E8F0] pb-6 space-y-2">
                <div className="flex items-center gap-2.5">
                  <Badge variant="success">GET</Badge>
                  <code className="font-mono text-sm font-bold text-[#0F172A]">/api/v1/me</code>
                </div>
                <p className="text-xs text-[#475569]">
                  Truy vấn thông tin tài khoản và số dư khả dụng hiện tại.
                </p>
                <CodeBlock
                  code={`{
  "success": true,
  "data": {
    "username": "email@example.com",
    "fullName": "Nguyen Van A",
    "balance": 1500000,
    "role": "customer",
    "bonusPercentage": 0
  }
}`}
                />
              </div>

              <div className="border-b border-[#E2E8F0] pb-6 space-y-2">
                <div className="flex items-center gap-2.5">
                  <Badge variant="success">GET</Badge>
                  <code className="font-mono text-sm font-bold text-[#0F172A]">
                    /api/v1/services
                  </code>
                </div>
                <p className="text-xs text-[#475569]">
                  Lấy toàn bộ danh mục, sản phẩm tài khoản và dịch vụ kèm đơn giá & tồn kho thực tế.
                </p>
                <CodeBlock
                  code={`{
  "success": true,
  "data": {
    "categories": [
      { "id": "cat_1", "name": "Facebook", "slug": "facebook", "type": "account" }
    ],
    "items": [
      {
        "id": "item_1",
        "name": "Via Facebook Limit 50",
        "categoryId": "cat_1",
        "type": "account",
        "price": 50000,
        "stock": 125,
        "minQuantity": 1,
        "maxQuantity": 125
      }
    ]
  }
}`}
                />
              </div>

              <div className="border-b border-[#E2E8F0] pb-6 space-y-2">
                <div className="flex items-center gap-2.5">
                  <Badge variant="info">POST</Badge>
                  <code className="font-mono text-sm font-bold text-[#0F172A]">
                    /api/v1/orders/buy
                  </code>
                </div>
                <p className="text-xs text-[#475569]">
                  Khởi tạo lệnh mua tài khoản số hoặc đặt đơn dịch vụ tăng tương tác.
                </p>
                <h5 className="text-xs font-semibold text-[#0F172A] pt-1">Request Body (JSON)</h5>
                <CodeBlock
                  code={`{
  "itemId": "id_san_pham_hoac_dich_vu",
  "type": "account",
  "quantity": 10,
  "links": [
    { "url": "https://facebook.com/123", "quantity": 1000 }
  ],
  "note": "Ghi chú đơn hàng"
}`}
                />
                <h5 className="text-xs font-semibold text-[#0F172A] pt-1">
                  Response (Mua tài khoản thành công)
                </h5>
                <CodeBlock
                  code={`{
  "success": true,
  "message": "Successfully purchased 1 accounts",
  "data": {
    "orderId": "order_xyz_123",
    "quantity": 1,
    "totalPrice": 50000,
    "accounts": [
      {
        "username": "uid|pass|2fa|email|passmail"
      }
    ]
  }
}`}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <Badge variant="success">GET</Badge>
                  <code className="font-mono text-sm font-bold text-[#0F172A]">
                    /api/v1/orders/[id]
                  </code>
                </div>
                <p className="text-xs text-[#475569]">
                  Kiểm tra trạng thái đơn hàng hoặc lấy lại dữ liệu tài khoản đã xuất.
                </p>
                <CodeBlock
                  code={`{
  "success": true,
  "data": {
    "id": "order_xyz_123",
    "type": "service",
    "status": "completed",
    "totalPrice": 10000
  }
}`}
                />
              </div>
            </div>
          )}

          {activeTab === "examples" && (
            <div className="space-y-6">
              <h1 className="text-xl font-bold text-[#0F172A]">Mã nguồn tích hợp mẫu</h1>

              <div>
                <h4 className="text-xs font-bold text-[#0F172A]">cURL</h4>
                <CodeBlock
                  code={`curl -X GET "${baseUrl}/api/v1/me" \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
                />
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#0F172A]">PHP (cURL — Timeout 20s)</h4>
                <CodeBlock
                  code={`<?php
$curl = curl_init();

curl_setopt_array($curl, array(
  CURLOPT_URL => '${baseUrl}/api/v1/services',
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_TIMEOUT => 20,
  CURLOPT_CUSTOMREQUEST => 'GET',
  CURLOPT_HTTPHEADER => array(
    'Authorization: Bearer YOUR_API_KEY'
  ),
));

$response = curl_exec($curl);
curl_close($curl);
echo $response;
?>`}
                />
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#0F172A]">Node.js (Fetch)</h4>
                <CodeBlock
                  code={`const buyAccount = async () => {
  const response = await fetch('${baseUrl}/api/v1/orders/buy', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer YOUR_API_KEY',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      itemId: '65f...123',
      type: 'account',
      quantity: 1
    })
  });

  const data = await response.json();
  console.log(data);
};

buyAccount();`}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
