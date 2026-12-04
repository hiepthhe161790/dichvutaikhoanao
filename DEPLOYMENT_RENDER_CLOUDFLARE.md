# HƯỚNG DẪN TRIỂN KHAI NEXT.JS TRÊN RENDER KẾT HỢP CLOUDFLARE

Tài liệu này hướng dẫn cách đưa ứng dụng Next.js Fullstack (Frontend & Backend chạy chung) lên máy chủ **Render** và cấu hình tối ưu hóa tốc độ tải trang, bảo mật qua **Cloudflare**.

Sự kết hợp này giúp:
- Chạy các tác vụ nền/cronjob không lo quá tải hoặc bị ngắt quãng giữa chừng.
- Giữ kết nối stream thanh toán real-time (SSE) hoạt động ổn định 24/7.
- Tận dụng mạng lưới CDN của Cloudflare để lưu bộ nhớ đệm (cache) giao diện, giúp web tải cực nhanh tại Việt Nam.

---

## 1. Bước 1: Deploy Next.js lên Render (Web Service)

1. Đăng nhập vào [Render Dashboard](https://dashboard.render.com/).
2. Click chọn **New +** -> **Web Service**.
3. Kết nối với tài khoản GitHub/GitLab của bạn và chọn Repository của dự án.
4. Tại màn hình cấu hình dịch vụ, thiết lập các thông số sau:
   - **Name:** Đặt tên dự án (ví dụ: `shop-tai-nguyen-247`).
   - **Language:** Chọn `Node`.
   - **Region:** Khuyên dùng chọn `Singapore` để có tốc độ ping về Việt Nam nhanh nhất và kết nối ổn định nhất tới MongoDB Atlas.
   - **Branch:** Chọn nhánh chạy bản chính thức (ví dụ: `main` hoặc `master`).
5. **Cấu hình Lệnh Build & Chạy:**
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm run start`
6. **Chọn gói phần cứng (Instance Type):**
   - > [!IMPORTANT]
     > Bắt buộc phải chọn tối thiểu gói **Starter ($7/tháng)**. Tuyệt đối **không dùng gói Free** vì server sẽ bị "ngủ" sau 15 phút không hoạt động, khiến khách vào sau phải chờ 1 phút khởi động và làm mất webhook nạp tiền của PayOS.
7. **Cấu hình Biến môi trường (Environment Variables):**
   - Click vào nút **Advanced** -> chọn **Add Environment Variable** để thêm đầy đủ các biến cấu hình từ file `.env` (tham khảo mẫu chuẩn tại `.env.example`):
     * `MONGODB_URI`: Đường dẫn kết nối MongoDB Atlas (lưu ý bật Network Access cho IP của Render hoặc `0.0.0.0/0` kèm mật khẩu mạnh).
     * `JWT_SECRET`: Khóa bí mật ký phiên đăng nhập JWT (chuỗi ngẫu nhiên >= 64 ký tự).
     * `ENCRYPTION_KEY`: **(BẮT BUỘC CỐ ĐỊNH)** Khóa mã hóa AES-256-GCM 64 ký tự hex (tạo bằng `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Dùng để mã hóa mật khẩu kho tài khoản, mã PIN thẻ cào và API Key kho ngoài — **lưu backup khóa này an toàn, tuyệt đối không thay đổi sau khi đã nạp kho**.
     * `CRON_SECRET`: Chuỗi bí mật xác thực cho các API chạy nền đối soát PayOS và dọn log định kỳ.
     * `NEXT_PUBLIC_APP_URL`: Tên miền chính thức của bạn (ví dụ: `https://tainguyen247.io.vn`).
     * `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`: Kích hoạt Upstash Redis dùng cho Rate Limiting, Distributed Lock chống trùng đơn và Cache tốc độ cao.
     * `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`: Thông tin tích hợp cổng thanh toán tự động PayOS.
     * `RESEND_API_KEY`, `EMAIL_VERIFIED_SENDER`, `EMAIL_NAME`, `ADMIN_ALERT_EMAIL`: Gửi email OTP quên mật khẩu và thông báo giao dịch.
     * `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`: Nhận cảnh báo tức thì qua Telegram khi có đơn nạp thủ công, thẻ cào chờ duyệt, cảnh báo số dư kho ngoài thấp hoặc đơn kho ngoài bị timeout cần đối soát.
8. Click **Create Web Service**. Đợi vài phút để Render tự động tải code, biên dịch và chạy server. Sau khi hoàn tất, Render sẽ cấp cho bạn một đường dẫn dạng: `https://shop-tai-nguyen-247.onrender.com`.

---

## 2. Bước 2: Thiết lập Tên miền trên Cloudflare

1. Đăng nhập hoặc đăng ký tài khoản miễn phí tại [Cloudflare](https://dash.cloudflare.com/).
2. Chọn **Add a Site** -> Nhập tên miền chính thức của bạn (ví dụ: `tainguyen247.io.vn`) -> Chọn gói **Free** (Miễn phí) rồi nhấn Continue.
3. Cloudflare sẽ tự động quét các bản ghi DNS hiện tại. Nhấn Continue tiếp tục.
4. Cloudflare sẽ cung cấp 2 địa chỉ **Nameservers** (ví dụ: `alan.ns.cloudflare.com` và `nell.ns.cloudflare.com`).
5. Đăng nhập vào trang quản lý đại lý tên miền nơi bạn mua (Mắt Bão, Pavietnam, Tenten, GoDaddy...), tìm phần cấu hình Nameservers, chọn tùy chỉnh và **thay thế toàn bộ Nameservers cũ bằng 2 Nameservers mới của Cloudflare**.
6. Đợi 5 - 15 phút để tên miền cập nhật DNS về Cloudflare thành công.

---

## 3. Bước 3: Cấu hình DNS trên Cloudflare trỏ về Render

1. Tại Dashboard Cloudflare tên miền của bạn, truy cập mục **DNS** -> **Records**.
2. **Thêm bản ghi cho tên miền chính (ví dụ: `tainguyen247.io.vn`):**
   - Click **Add Record**.
   - **Type (Loại):** Chọn `CNAME`.
   - **Name (Tên):** Nhập `@` (đại diện cho tên miền gốc).
   - **Target (Mục tiêu):** Nhập đường dẫn Render đã cấp ở Bước 1 (ví dụ: `shop-tai-nguyen-247.onrender.com`).
   - **Proxy status:** Bật **Proxied** (Đám mây màu cam). Việc này cho phép Cloudflare bảo mật IP của Render và kích hoạt CDN.
   - Click **Save**.
3. **Thêm bản ghi cho tên miền phụ `www` (ví dụ: `www.tainguyen247.io.vn`):**
   - Click **Add Record**.
   - **Type (Loại):** Chọn `CNAME`.
   - **Name (Tên):** Nhập `www`.
   - **Target (Mục tiêu):** Nhập địa chỉ Render (ví dụ: `shop-tai-nguyen-247.onrender.com`).
   - **Proxy status:** Bật **Proxied** (Đám mây màu cam).
   - Click **Save**.
4. **Khai báo tên miền trên Render:**
   - Quay lại Render Dashboard -> Vào Web Service của bạn -> Vào mục **Settings**.
   - Kéo xuống mục **Custom Domains** -> Click **Add Custom Domain**.
   - Nhập tên miền của bạn (ví dụ: `tainguyen247.io.vn`) rồi bấm Save. Làm tương tự cho tên miền `www.tainguyen247.io.vn`.

---

## 4. Bước 4: Cấu hình SSL/TLS (Cực kỳ quan trọng)

> [!WARNING]
> Nếu bạn bỏ qua hoặc cấu hình sai bước này, Next.js sẽ bị rơi vào vòng lặp chuyển hướng vô hạn và hiển thị lỗi `ERR_TOO_MANY_REDIRECTS` trên trình duyệt.

1. Tại Dashboard Cloudflare của tên miền, chọn mục **SSL/TLS** ở thanh menu trái -> Chọn tab **Overview**.
2. Tại mục **SSL/TLS encryption mode**, chọn chế độ: **Full** hoặc **Full (strict)**.
   * *Giải thích:* Không chọn chế độ *Flexible* vì Render mặc định đã bắt buộc HTTPS (chạy SSL tự động). Việc để Flexible sẽ làm Cloudflare gửi request HTTP thường vào Render và bị Render redirect sang HTTPS, tạo ra vòng lặp vô hạn.

---

## 5. Bước 5: Cấu hình Cache Rules tối ưu hóa tốc độ tải trang

Next.js sinh ra rất nhiều tài nguyên tĩnh trong thư mục `_next/static/` (như file JavaScript và CSS cho từng trang). Để Cloudflare lưu cache các file này ở Việt Nam nhằm tăng tốc độ load trang:

1. Trên Cloudflare, vào mục **Caching** -> **Cache Rules**.
2. Click **Create Rule**.
3. Thiết lập thông tin Rule:
   - **Rule name:** `Cache NextJS Assets`
   - **If incoming requests match... (Điều kiện):**
     * **Field:** `URI Path`
     * **Operator:** `starts with`
     * **Value:** `/_next/static/`
   - **Then... (Hành động):**
     * Chọn **Eligible for cache** (Cho phép cache).
     * Tại mục **Edge TTL**, chọn **Override with status code** -> Click **Add status code** -> Nhập `200` và chọn thời gian `1 month` (1 tháng).
4. Click **Deploy** để kích hoạt.

> [!TIP]
> Bạn nên tạo thêm một Cache Rule thứ hai để bỏ qua cache (Bypass cache) cho các đường dẫn nhạy cảm:
> - Cấu hình điều kiện: `URI Path` -> `starts with` -> `/api/` hoặc `/admin/`.
> - Hành động: Chọn **Bypass cache** để đảm bảo dữ liệu đơn hàng mua bán và trang quản trị luôn được cập nhật mới nhất từ database.

---

## 6. Hướng dẫn vận hành & Khắc phục sự cố

*   **Xóa Cache khi cập nhật giao diện (Purge Cache):** Mỗi khi bạn cập nhật code và deploy bản mới lên Render, giao diện cũ có thể vẫn bị lưu ở Cloudflare khiến khách hàng chưa thấy thay đổi. Hãy truy cập Cloudflare -> Chọn **Caching** -> **Configuration** -> Click chọn **Purge Everything** để làm mới cache toàn hệ thống.
*   **Bảo mật Webhook & Cron Đối Soát Tự Động PayOS:**
    * Địa chỉ nhận Webhook PayOS chính thức: `https://tainguyen247.io.vn/api/webhooks` (kiểm tra chữ ký HMAC-SHA256 và khớp chính xác số tiền).
    * Thiết lập thêm 1 lịch gọi tự động mỗi **3–5 phút** (qua Render Cron Job hoặc dịch vụ miễn phí `cron-job.org`) gọi `GET https://tainguyen247.io.vn/api/cron/payos-reconcile` kèm Header `Authorization: Bearer <CRON_SECRET>` để tự động cộng tiền bù cho các hóa đơn bị rớt mạng Webhook và đánh dấu hết hạn các hóa đơn quá 30 phút.
    * Thiết lập lịch dọn dẹp dữ liệu tạm mỗi ngày 1 lần: `POST https://tainguyen247.io.vn/api/webhooks/cleanup` kèm Header `Authorization: Bearer <CRON_SECRET>`.
*   **Theo dõi Uptime:** Bạn có thể dùng các dịch vụ miễn phí như *UptimeRobot* gọi định kỳ vào API kiểm tra sức khỏe hệ thống: `https://tainguyen247.io.vn/api/health` (trả HTTP `200` khi MongoDB hoạt động tốt và `503` khi mất kết nối DB).
