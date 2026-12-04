import Link from "next/link";
import { APP_NAME } from "@/constants/app";
import { Button } from "@/app/components/ui/button";
import { CheckCircle2, ArrowRight } from "lucide-react";

const PRODUCT_GROUPS = [
  {
    title: "Tài khoản Shopee",
    desc: "Tài khoản Shopee xác minh số điện thoại, hỗ trợ kèm cookie đăng nhập nhanh phục vụ mua sắm và vận hành gian hàng.",
    points: [
      "Xuất tài khoản tự động ngay sau khi thanh toán",
      "Bảo hành đăng nhập lần đầu trong 24 giờ",
      "Hỗ trợ tải xuống định dạng .txt và .csv",
    ],
  },
  {
    title: "Tài khoản TikTok",
    desc: "Tài khoản TikTok Việt Nam và quốc tế: tài khoản cổ ngâm lâu, bật sẵn Live, Giỏ hàng và TikTok Ads.",
    points: [
      "Đầy đủ thông tin Email gốc khôi phục",
      "Lịch sử hoạt động sạch, kiểm duyệt đầu vào",
      "Thanh toán nhanh qua số dư ví QR 24/7",
    ],
  },
  {
    title: "Gmail & Hotmail cổ",
    desc: "Tài khoản Gmail và Hotmail/Outlook chính hãng đã ngâm đủ thời gian, phục vụ đăng ký dịch vụ và vận hành marketing.",
    points: [
      "Định dạng chuẩn dễ tích hợp công cụ tự động",
      "Cam kết độc bản, tự động khóa khỏi kho sau bán",
      "Hỗ trợ đấu nối qua Developer API v1 cho đại lý",
    ],
  },
  {
    title: "Dịch vụ Tăng tương tác & Đặt đơn hộ",
    desc: "Giải pháp tăng lượt theo dõi, lượt thích, lượt xem và đặt đơn hộ vận chuyển cho Shopee, Lazada, TikTok.",
    points: [
      "Nhiều máy chủ tốc độ rõ ràng để lựa chọn",
      "Theo dõi tiến trình xử lý đơn trực tiếp",
      "Hoàn tiền ví nếu máy chủ không thể thực hiện",
    ],
  },
];

export default function KeywordLandingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Clean Header Block */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] leading-tight">
          Hệ thống cung cấp tài khoản số Shopee, TikTok, Gmail, Hotmail — {APP_NAME}
        </h1>
        <p className="text-sm text-[#475569] leading-relaxed max-w-3xl">
          Phân phối tài nguyên số tự động 24/7, niêm yết tồn kho thực tế, bàn giao tức thì sau thanh toán và bảo hành rõ ràng theo từng danh mục.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button asChild>
            <Link href="/">
              Xem bảng giá & mua ngay
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/faq">Câu hỏi thường gặp</Link>
          </Button>
        </div>
      </div>

      {/* Categories Overview */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">Danh mục tài nguyên đang cung cấp</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PRODUCT_GROUPS.map((group) => (
            <div
              key={group.title}
              className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#0F172A]">{group.title}</h3>
              <p className="text-xs text-[#475569] leading-relaxed">{group.desc}</p>
              <ul className="space-y-1.5 pt-1 text-xs text-[#0F172A]">
                {group.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-[#059669] shrink-0 mt-0.5"
                      strokeWidth={1.75}
                    />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* 4-Step Process */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">Quy trình giao dịch 4 bước</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "01",
              title: "Đăng ký tài khoản",
              desc: "Tạo tài khoản bằng Email và Số điện thoại trong 30 giây.",
            },
            {
              step: "02",
              title: "Nạp số dư ví",
              desc: "Quét mã QR ngân hàng tự động 24/7, cộng thưởng tới 5%.",
            },
            {
              step: "03",
              title: "Chọn sản phẩm",
              desc: "Lọc nền tảng, kiểm tra tồn kho thực tế và nhập số lượng cần mua.",
            },
            {
              step: "04",
              title: "Nhận dữ liệu ngay",
              desc: "Sao chép 1 chạm hoặc tải file .txt / .csv tại Lịch sử mua hàng.",
            },
          ].map((item) => (
            <div key={item.step} className="space-y-1.5">
              <span className="inline-block rounded-md bg-[#ECFDF5] px-2 py-0.5 font-mono text-xs font-bold text-[#059669] tabular-nums">
                Bước {item.step}
              </span>
              <h3 className="text-sm font-semibold text-[#0F172A]">{item.title}</h3>
              <p className="text-xs text-[#475569] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
