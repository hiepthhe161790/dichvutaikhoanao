"use client";

import { KeyRound, Globe, CreditCard, Bell, ShieldCheck } from "lucide-react";
import { APP_NAME } from "@/constants/app";

export function DocsPage() {
  const sections = [
    {
      icon: KeyRound,
      title: "1. Quản lý Sản phẩm & Nạp kho tài khoản",
      intro: "Quy trình chuẩn khi mở bán một mặt hàng tài khoản số mới:",
      steps: [
        "Vào phân khu Kho & Sản phẩm → Danh mục để khởi tạo nhóm hàng theo nền tảng (Gmail, Hotmail, Shopee, TikTok...).",
        "Chuyển sang Sản phẩm → Thêm sản phẩm, cấu hình giá bán lẻ và chuỗi định dạng cột (VD: username|password|email|emailPassword).",
        "Mở Kho tài khoản, chọn sản phẩm vừa tạo và dán danh sách tài khoản (mỗi dòng 1 tài khoản) để hệ thống tự động bóc tách và cộng tồn kho.",
      ],
    },
    {
      icon: Globe,
      title: "2. Kết nối Nguồn API Ngoài (Dự phòng hết tồn)",
      intro: "Tự động lấy hàng từ đối tác khi kho nội bộ về 0:",
      steps: [
        "Tại Nguồn API ngoài, thêm cấu hình Base URL, phương thức xác thực và quy tắc giải mã JSON trả về.",
        "Bấm biểu tượng Kiểm tra kết nối để xác nhận khóa API hợp lệ và kiểm tra số dư ví đại lý bên đối tác.",
        "Sang tab Liên kết sản phẩm để nối mặt hàng nội bộ với Product ID đối tác theo thứ tự ưu tiên (1 → 2 → 3).",
        "Nếu đơn gọi API bị timeout, tiền khách sẽ được tạm giữ tại tab Nhật ký & Đối soát để Admin kiểm tra trước khi Hoàn tiền hoặc Xác nhận đã giao.",
      ],
    },
    {
      icon: CreditCard,
      title: "3. Đối soát Nạp tiền QR & Thẻ cào",
      intro: "Vận hành luồng tiền vào an toàn và chính xác:",
      steps: [
        "Cổng PayOS tự động xác thực chữ ký HMAC và cộng ví ngay khi khách quét mã QR đúng nội dung chuyển khoản.",
        "Trường hợp khách chuyển khoản thủ công hoặc sai nội dung: đối chiếu sao kê thực tế rồi duyệt tay tại mục Tài chính & Đối soát → Giao dịch nạp.",
        "Với yêu cầu đổi thẻ cào: sao chép Seri/PIN tại mục Duyệt thẻ cào để kiểm tra mệnh giá trước khi bấm Duyệt hoặc Từ chối kèm lý do.",
      ],
    },
    {
      icon: Bell,
      title: "4. Phân quyền Nhân sự & Nhật ký Kiểm toán",
      intro: "Kiểm soát rủi ro nội bộ trong quá trình vận hành:",
      steps: [
        "Tài khoản vai trò Nhân viên (Staff) chỉ được truy cập các phân khu vận hành được cấp phép, không thể tự ý xóa kho hoặc can thiệp cấu hình cốt lõi.",
        "Mọi thao tác cộng/trừ ví thủ công, hoàn tiền đơn hàng, duyệt lệnh nạp hoặc thay đổi cài đặt đều được lưu vết kèm IP tại Nhật ký hoạt động.",
      ],
    },
  ];

  return (
    <div className="max-w-5xl space-y-5 pb-8">
      {/* Clean Header Card */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <span className="inline-flex rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-medium text-[#059669]">
          Sổ tay vận hành nội bộ
        </span>
        <h1 className="mt-2 text-lg font-semibold text-[#0F172A]">
          Hướng dẫn vận hành quản trị {APP_NAME}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
          Tài liệu chuẩn hóa quy trình nhập kho, kết nối nguồn cung dự phòng, đối soát thanh toán và giám sát an toàn tài chính dành cho Quản trị viên và Nhân viên vận hành.
        </p>
      </div>

      {/* Operational Guides Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sections.map((sec) => {
          const Icon = sec.icon;
          return (
            <div
              key={sec.title}
              className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                  <Icon className="size-4" strokeWidth={1.75} />
                </div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  {sec.title}
                </h2>
              </div>

              <p className="text-xs text-[#475569]">{sec.intro}</p>

              <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#475569]">
                {sec.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>

      {/* Security Notice */}
      <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
        <div className="flex items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-[#B45309]"
            strokeWidth={1.75}
          />
          <div className="space-y-1 text-xs text-[#92400E]">
            <p className="font-semibold">Nguyên tắc an toàn bắt buộc</p>
            <p className="leading-relaxed">
              1. Tuyệt đối không chia sẻ API Key đối tác hoặc Checksum Key cổng thanh toán ra bên ngoài. • 2. Luôn ghi rõ lý do sổ quỹ khi cộng/trừ số dư ví khách hàng thủ công. • 3. Định kỳ kiểm tra tỷ giá nguồn API ngoài để đảm bảo biên lợi nhuận dương trên từng mặt hàng.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
