import Link from 'next/link';
import { APP_NAME } from '@/constants/app';

export default function KeywordLandingPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white py-12">
        <div className="max-w-4xl mx-auto px-4">
          <h1 className="text-3xl md:text-5xl font-bold mb-4">
            Hệ Thống Cung Cấp Tài Khoản Số - Shopee, TikTok, Gmail, Hotmail Uy Tín | {APP_NAME}
          </h1>
          <p className="text-lg md:text-xl text-blue-100 mb-6">
            Nền tảng phân phối tài nguyên số tự động 24/7, kiểm duyệt chất lượng đầu vào nghiêm ngặt, bàn giao tức thì sau khi thanh toán.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link href="/" className="bg-white text-blue-600 px-8 py-3 rounded-xl font-semibold hover:bg-gray-100 transition shadow-md">
              Mua Tài Khoản Ngay
            </Link>
            <Link href="/faq" className="border border-white text-white px-8 py-3 rounded-xl font-semibold hover:bg-blue-700 transition">
              Câu Hỏi Thường Gặp
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* What We Offer */}
        <section className="mb-12">
          <h2 className="text-2xl md:text-3xl font-bold mb-6 text-gray-900 dark:text-white">
            Danh Mục Tài Nguyên Số Đang Cung Cấp
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-6 rounded-2xl">
              <h3 className="text-xl font-bold text-blue-600 dark:text-blue-400 mb-3">Tài Khoản Shopee</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-4 text-sm leading-relaxed">
                Tài khoản Shopee đã xác minh số điện thoại, hỗ trợ kèm cookie đăng nhập nhanh, phù hợp cho nhu cầu mua sắm và vận hành gian hàng.
              </p>
              <ul className="text-gray-600 dark:text-gray-400 space-y-2 text-sm">
                <li>✓ Đơn giá cạnh tranh, chiết khấu nạp tiền hấp dẫn</li>
                <li>✓ Bảo hành đăng nhập lần đầu trong 24 giờ</li>
                <li>✓ Hệ thống xuất tài khoản tự động 24/7</li>
                <li>✓ Hỗ trợ tải xuống định dạng TXT và Excel</li>
              </ul>
            </div>

            <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-6 rounded-2xl">
              <h3 className="text-xl font-bold text-blue-600 dark:text-blue-400 mb-3">Tài Khoản TikTok</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-4 text-sm leading-relaxed">
                Đa dạng phân khúc tài khoản TikTok Việt Nam và quốc tế: tài khoản cổ ngâm lâu, tài khoản bật sẵn Live, Giỏ hàng và TikTok Ads.
              </p>
              <ul className="text-gray-600 dark:text-gray-400 space-y-2 text-sm">
                <li>✓ Kèm thông tin Email gốc khôi phục đầy đủ</li>
                <li>✓ Tài khoản có lịch sử hoạt động sạch, độ tin cậy cao</li>
                <li>✓ Bảo hành 1 đổi 1 theo quy định trong 24 giờ</li>
                <li>✓ Thanh toán tự động qua mã QR ngân hàng</li>
              </ul>
            </div>

            <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-6 rounded-2xl">
              <h3 className="text-xl font-bold text-blue-600 dark:text-blue-400 mb-3">Email Gmail & Hotmail Cổ</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-4 text-sm leading-relaxed">
                Tài khoản Gmail và Hotmail/Outlook chính hãng đã ngâm đủ thời gian, hạn chế xác minh lại, phục vụ đăng ký dịch vụ và маркетинг.
              </p>
              <ul className="text-gray-600 dark:text-gray-400 space-y-2 text-sm">
                <li>✓ Định dạng chuẩn dễ dàng tích hợp công cụ tự động</li>
                <li>✓ Cam kết tài khoản độc bản, xóa khỏi kho sau khi bán</li>
                <li>✓ Không giới hạn số lượng mua mỗi đơn</li>
                <li>✓ Hỗ trợ kết nối qua Developer API cho đại lý</li>
              </ul>
            </div>

            <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-6 rounded-2xl">
              <h3 className="text-xl font-bold text-blue-600 dark:text-blue-400 mb-3">Dịch Vụ Tăng Tương Tác & Đặt Đơn</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-4 text-sm leading-relaxed">
                Giải pháp tăng lượt theo dõi (Follow), lượt thích (Like), lượt xem cho gian hàng Shopee, Lazada và kênh TikTok an toàn, tự nhiên.
              </p>
              <ul className="text-gray-600 dark:text-gray-400 space-y-2 text-sm">
                <li>✓ Nhiều máy chủ tốc độ cao để lựa chọn</li>
                <li>✓ Theo dõi trạng thái xử lý đơn hàng trực quan</li>
                <li>✓ Hoàn tiền tự động nếu đơn hàng không thể thực hiện</li>
                <li>✓ Đội ngũ kỹ thuật hỗ trợ xuyên suốt 24/7</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Why Choose Us */}
        <section className="mb-12">
          <h2 className="text-2xl md:text-3xl font-bold mb-6 text-gray-900 dark:text-white">
            Ưu Điểm Khi Giao Dịch Tại {APP_NAME}
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-6 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl">
              <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-2">Uy Tín</div>
              <h3 className="text-lg font-bold mb-2">Bảo Hành Rõ Ràng</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Bảo hành 1 đổi 1 hoặc hoàn tiền vào ví trong 24 giờ đối với mọi tài khoản bị lỗi đăng nhập lần đầu hoặc sai mô tả.
              </p>
            </div>
            <div className="text-center p-6 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl">
              <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-2">24/7</div>
              <h3 className="text-lg font-bold mb-2">Nạp & Mua Tự Động</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Tích hợp cổng thanh toán tự động PayOS, cộng số dư chỉ sau 10–30 giây kể cả ban đêm hay ngày nghỉ lễ.
              </p>
            </div>
            <div className="text-center p-6 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl">
              <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-2">Bảo Mật</div>
              <h3 className="text-lg font-bold mb-2">Tài Nguyên Độc Bản</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Mỗi tài khoản chỉ được bán duy nhất một lần, mã hóa an toàn trong cơ sở dữ liệu và xuất file nhanh chóng.
              </p>
            </div>
          </div>
        </section>

        {/* Process */}
        <section className="mb-12">
          <h2 className="text-2xl md:text-3xl font-bold mb-6 text-gray-900 dark:text-white">
            Quy Trình Mua Tài Khoản 4 Bước
          </h2>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center mx-auto mb-3 text-xl font-bold">
                1
              </div>
              <h3 className="font-bold mb-2">Đăng Ký & Đăng Nhập</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Tạo tài khoản miễn phí chỉ trong 30 giây bằng Email và Số điện thoại.</p>
            </div>

            <div className="text-center p-4">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center mx-auto mb-3 text-xl font-bold">
                2
              </div>
              <h3 className="font-bold mb-2">Nạp Tiền Vào Ví</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Quét mã QR ngân hàng tự động và nhận thêm tới 5% khuyến mãi nạp tiền.</p>
            </div>

            <div className="text-center p-4">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center mx-auto mb-3 text-xl font-bold">
                3
              </div>
              <h3 className="font-bold mb-2">Chọn Sản Phẩm</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Chọn danh mục tài khoản cần mua, nhập số lượng và xác nhận thanh toán.</p>
            </div>

            <div className="text-center p-4">
              <div className="w-12 h-12 bg-blue-600 text-white rounded-full flex items-center justify-center mx-auto mb-3 text-xl font-bold">
                4
              </div>
              <h3 className="font-bold mb-2">Nhận Tài Khoản Ngay</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">Sao chép trực tiếp trên màn hình hoặc tải file TXT / Excel trong Lịch sử mua hàng.</p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-900 dark:to-slate-800 border border-blue-200 dark:border-slate-700 p-8 rounded-2xl text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-3 text-gray-900 dark:text-white">
            Sẵn Sàng Trải Nghiệm Dịch Vụ Tại {APP_NAME}?
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Khám phá ngay danh sách sản phẩm đang có sẵn trong kho với mức giá tốt nhất.
          </p>
          <Link href="/" className="inline-block bg-blue-600 text-white px-8 py-3.5 rounded-xl font-bold hover:bg-blue-700 transition shadow-lg">
            Xem Bảng Giá Tài Khoản
          </Link>
        </section>
      </div>
    </div>
  );
}
