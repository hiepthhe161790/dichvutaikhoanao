"use client";

import { Shield } from "lucide-react";
import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E2E8F0] pb-4">
          <h1 className="text-xl font-bold text-[#0F172A]">Chính sách bảo mật thông tin</h1>
          <p className="mt-1 text-xs text-[#475569]">
            Quy định về thu thập, mã hóa và bảo vệ dữ liệu tài khoản cũng như lịch sử giao dịch của khách hàng.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F172A]">1. Phạm vi thông tin thu thập</h2>
          <ul className="list-disc pl-5 space-y-1 text-xs text-[#475569] leading-relaxed">
            <li>Thông tin định danh tài khoản: Họ tên, Email và Số điện thoại liên hệ.</li>
            <li>Nhật ký giao dịch: Hóa đơn nạp tiền, biến động số dư ví và lịch sử đơn mua hàng.</li>
            <li>Thông tin kỹ thuật cơ bản (IP, phiên đăng nhập) nhằm ngăn chặn truy cập trái phép.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F172A]">2. Mục đích sử dụng dữ liệu</h2>
          <ul className="list-disc pl-5 space-y-1 text-xs text-[#475569] leading-relaxed">
            <li>Xác thực người dùng và bàn giao tài nguyên số tự động đúng chủ sở hữu.</li>
            <li>Đối soát tự động các giao dịch chuyển khoản ngân hàng / PayOS.</li>
            <li>Tiếp nhận và xử lý yêu cầu bảo hành hoặc hỗ trợ kỹ thuật.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#059669]">
            <Shield className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            Cam kết độc bản dữ liệu tài khoản xuất kho
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#065F46] leading-relaxed">
            <li>
              <strong>Xuất kho độc bản:</strong> Mỗi tài khoản chỉ bán duy nhất một lần và được chuyển trạng thái đã bán ngay trong giao dịch nguyên tử (atomic).
            </li>
            <li>
              <strong>Mã hóa lưu trữ:</strong> Dữ liệu nhạy cảm và khóa kết nối được mã hóa an toàn trong cơ sở dữ liệu; mật khẩu người dùng được băm một chiều.
            </li>
            <li>
              <strong>Không chia sẻ bên thứ ba:</strong> Tuyệt đối không mua bán hay tiết lộ danh sách giao dịch của khách hàng cho bất kỳ bên thứ ba thương mại nào.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F172A]">3. Cookie & Phiên đăng nhập</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Hệ thống sử dụng HTTP-only Cookie để duy trì phiên đăng nhập an toàn chống tấn công XSS. Bạn có thể đăng xuất bất kỳ lúc nào để xóa phiên làm việc hiện tại.
          </p>
        </section>

        <div className="flex items-center gap-4 border-t border-[#E2E8F0] pt-4 text-xs">
          <Link href="/" className="font-semibold text-[#059669] hover:underline">
            Về trang chủ
          </Link>
          <span className="text-[#CBD5E1]">•</span>
          <Link href="/terms" className="font-semibold text-[#475569] hover:text-[#0F172A]">
            Điều khoản dịch vụ
          </Link>
        </div>
      </div>
    </div>
  );
}
