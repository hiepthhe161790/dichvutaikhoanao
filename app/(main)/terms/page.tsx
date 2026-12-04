"use client";

import { ShieldCheck, AlertTriangle } from "lucide-react";
import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E2E8F0] pb-4">
          <h1 className="text-xl font-bold text-[#0F172A]">Điều khoản dịch vụ & Chính sách bảo hành</h1>
          <p className="mt-1 text-xs text-[#475569]">
            Vui lòng đọc kỹ quy định giao dịch và điều kiện bảo hành tài nguyên số trước khi mua hàng.
          </p>
        </div>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F172A]">1. Chấp thuận điều khoản</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Khi đăng ký tài khoản và thực hiện giao dịch trên hệ thống, bạn xác nhận đã đọc, hiểu và đồng ý tuân thủ toàn bộ điều khoản và chính sách dưới đây.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F172A]">2. Bảo mật tài khoản thành viên</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Người dùng tự chịu trách nhiệm bảo mật mật khẩu đăng nhập và khóa kết nối API Key cá nhân. Không chia sẻ thông tin đăng nhập hoặc nhúng API Key lên mã nguồn công khai.
          </p>
        </section>

        <section className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#059669]">
            <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            Chính sách bảo hành & đổi trả tài khoản
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#065F46] leading-relaxed">
            <li>
              <strong>Thời hạn bảo hành:</strong> Trong vòng <strong>24 giờ</strong> kể từ thời điểm đơn hàng được bàn giao trên hệ thống.
            </li>
            <li>
              <strong>Trường hợp được bảo hành (1 đổi 1 hoặc hoàn ví):</strong> Tài khoản sai mật khẩu ngay lần đăng nhập đầu tiên, bị khóa từ trước thời điểm mua hoặc thiếu trường dữ liệu so với mô tả sản phẩm.
            </li>
            <li>
              <strong>Trường hợp từ chối bảo hành:</strong> Tài khoản phát sinh khóa/checkpoint sau khi khách hàng đã đăng nhập thành công, đổi thông tin bảo mật trên môi trường IP/thiết bị bất thường hoặc sử dụng sai quy định của nền tảng gốc.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-[#0F172A]">3. Quy định sử dụng hợp pháp</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Khách hàng cam kết chỉ sử dụng tài nguyên đã mua vào mục đích kinh doanh, quảng cáo và vận hành hợp pháp. Nghiêm cấm sử dụng vào các hành vi:
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
            {[
              "Lừa đảo, chiếm đoạt tài sản",
              "Phát tán mã độc, thư rác trái phép",
              "Tấn công mạng, xâm nhập dữ liệu",
              "Mọi hành vi vi phạm pháp luật Việt Nam",
            ].map((rule) => (
              <div
                key={rule}
                className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-red-700 font-medium"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" strokeWidth={1.75} />
                {rule}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-bold text-[#0F172A]">4. Lưu trữ & sao lưu dữ liệu đơn hàng</h2>
          <p className="text-xs text-[#475569] leading-relaxed">
            Sau khi nhận tài khoản, quý khách chủ động tải file <strong>.txt</strong> hoặc <strong>.csv</strong> về thiết bị cá nhân và thay đổi mật khẩu/thông tin khôi phục để đảm bảo an toàn tuyệt đối.
          </p>
        </section>

        <div className="flex items-center gap-4 border-t border-[#E2E8F0] pt-4 text-xs">
          <Link href="/" className="font-semibold text-[#059669] hover:underline">
            Về trang chủ
          </Link>
          <span className="text-[#CBD5E1]">•</span>
          <Link href="/privacy" className="font-semibold text-[#475569] hover:text-[#0F172A]">
            Chính sách bảo mật
          </Link>
        </div>
      </div>
    </div>
  );
}
