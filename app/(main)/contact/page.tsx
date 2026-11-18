"use client";

import { useState } from 'react';
import Link from 'next/link';
import { PhoneIcon, MailIcon, ClockIcon, MessageCircleIcon, CheckCircleIcon, XCircleIcon, ShieldCheckIcon } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { useAuthContext } from '@/lib/context/AuthContext';
import { APP_NAME } from '@/constants/app';

export default function ContactPage() {
  const { settings, loading: settingsLoading, error: settingsError } = useSettingsContext();
  const { user, isLoading: userLoading } = useAuthContext();
  const [error] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    subject: '',
    category: 'general' as 'general' | 'payment' | 'technical' | 'account' | 'other',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
    message: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitResult(null);

    try {
      const response = await apiClient.createSupportTicket(formData);
      if (response.success) {
        setSubmitResult({ success: true, message: 'Tin nhắn đã được gửi thành công!' });
        setFormData({
          subject: '',
          category: 'general',
          priority: 'medium',
          message: ''
        });
      } else {
        setSubmitResult({ success: false, message: response.error || 'Có lỗi xảy ra khi gửi tin nhắn.' });
      }
    } catch (err) {
      setSubmitResult({ success: false, message: 'Không thể kết nối đến máy chủ. Vui lòng thử lại.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (settingsLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (settingsError || error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-900 dark:to-slate-800 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            Không thể tải dữ liệu liên hệ
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            {error || settingsError}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Liên hệ với chúng tôi
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Chúng tôi luôn sẵn sàng hỗ trợ bạn. Hãy liên hệ với chúng tôi qua các kênh sau.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
          {/* Contact Information */}
          <div className="space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                Thông tin liên hệ
              </h2>

              <div className="space-y-6">
                {/* Platform Name */}
                <div className="flex items-start space-x-4">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 text-xl font-bold">
                      {settings?.platformName?.charAt(0)?.toUpperCase() || 'P'}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {settings?.platformName || APP_NAME}
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400">
                      Nền tảng dịch vụ tài khoản chất lượng cao
                    </p>
                  </div>
                </div>

                {/* Phone */}
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                    <PhoneIcon className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Điện thoại
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400">
                      {settings?.platformPhone || 'Chưa cập nhật'}
                    </p>
                  </div>
                </div>

                {/* Email */}
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                    <MailIcon className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Email
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400">
                      {settings?.platformEmail || 'Chưa cập nhật'}
                    </p>
                  </div>
                </div>

                {/* Support Hours */}
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center">
                    <ClockIcon className="w-6 h-6 text-orange-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Giờ hỗ trợ
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400">
                      24/7 - Hỗ trợ mọi lúc
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Service Information */}
            <div className="bg-white dark:bg-slate-800 rounded-lg p-6 shadow-lg">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                Thông tin giao dịch & hỗ trợ
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Nạp tối thiểu:</span>
                  <span className="text-gray-900 dark:text-white font-medium">
                    {(settings?.minDeposit || 10000).toLocaleString('vi-VN')} đ
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Nạp tối đa / giao dịch:</span>
                  <span className="text-gray-900 dark:text-white font-medium">
                    {(settings?.maxDeposit || 50000000).toLocaleString('vi-VN')} đ
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Thời gian bàn giao tài khoản:</span>
                  <span className="text-green-600 dark:text-green-400 font-semibold">
                    Tự động tức thì (24/7)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Thời hạn bảo hành đăng nhập:</span>
                  <span className="text-gray-900 dark:text-white font-medium">
                    24 giờ kể từ lúc mua
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="bg-white dark:bg-slate-800 rounded-lg p-6 shadow-lg">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Gửi yêu cầu hỗ trợ
            </h2>

            {userLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : !user ? (
              <div className="text-center py-8">
                <div className="mb-4">
                  <div className="w-16 h-16 bg-yellow-100 dark:bg-yellow-900/30 rounded-full flex items-center justify-center mx-auto">
                    <ShieldCheckIcon className="w-8 h-8 text-yellow-600" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Yêu cầu đăng nhập
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Bạn cần đăng nhập để gửi phiếu yêu cầu hỗ trợ trực tiếp trên hệ thống.
                </p>
                <Link
                  href="/auth/login?redirect=/contact"
                  className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition"
                >
                  Đăng nhập ngay
                </Link>
              </div>
            ) : (
              <>
                {submitResult && (
                  <div className={`mb-6 p-4 rounded-lg flex items-center space-x-2 ${
                    submitResult.success
                      ? 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200'
                      : 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200'
                  }`}>
                    {submitResult.success ? (
                      <CheckCircleIcon className="w-5 h-5" />
                    ) : (
                      <XCircleIcon className="w-5 h-5" />
                    )}
                    <span>{submitResult.message}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Tiêu đề
                </label>
                <input
                  type="text"
                  name="subject"
                  value={formData.subject}
                  onChange={handleInputChange}
                  required
                  maxLength={200}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-gray-900 dark:text-white"
                  placeholder="Nhập tiêu đề vấn đề"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Danh mục
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-gray-900 dark:text-white"
                >
                  <option value="general">Tổng quát</option>
                  <option value="payment">Thanh toán</option>
                  <option value="technical">Kỹ thuật</option>
                  <option value="account">Tài khoản</option>
                  <option value="other">Khác</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Độ ưu tiên
                </label>
                <select
                  name="priority"
                  value={formData.priority}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-gray-900 dark:text-white"
                >
                  <option value="low">Thấp</option>
                  <option value="medium">Trung bình</option>
                  <option value="high">Cao</option>
                  <option value="urgent">Khẩn cấp</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Nội dung tin nhắn
                </label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  rows={5}
                  required
                  className="w-full px-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-slate-700 text-gray-900 dark:text-white resize-none"
                  placeholder="Mô tả chi tiết vấn đề bạn gặp phải..."
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed font-medium transition duration-200 flex items-center justify-center space-x-2"
              >
                {submitting ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                ) : (
                  <MessageCircleIcon className="w-5 h-5" />
                )}
                <span>{submitting ? 'Đang gửi...' : 'Gửi yêu cầu hỗ trợ'}</span>
              </button>
            </form>

            <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <p className="text-sm text-blue-800 dark:text-blue-200">
                <strong>Lưu ý:</strong> Yêu cầu hỗ trợ của bạn sẽ được xử lý trong vòng 24 giờ. Đối với vấn đề khẩn cấp, vui lòng liên hệ trực tiếp qua điện thoại.
              </p>
            </div>
              </>
            )}
          </div>
        </div>

        {/* FAQ Section */}
        <div className="mt-16 max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white text-center mb-8">
            Câu hỏi thường gặp
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 rounded-lg p-6 shadow-lg">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Làm thế nào để nạp tiền?
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Bạn có thể nạp tiền qua các phương thức thanh toán điện tử hoặc chuyển khoản ngân hàng. Số tiền tối thiểu là {(settings?.minDeposit || 0).toLocaleString('vi-VN')} đ.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-lg p-6 shadow-lg">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Thời gian bàn giao đơn hàng?
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Đơn mua tài khoản số được hệ thống bàn giao tự động ngay lập tức sau khi thanh toán. Đơn dịch vụ tăng tương tác xử lý trong 1–24 giờ tùy máy chủ.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-lg p-6 shadow-lg">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Chính sách bảo hành & hoàn tiền?
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Hỗ trợ bảo hành 1 đổi 1 hoặc hoàn tiền 100% vào số dư ví trong vòng 24 giờ đối với các tài khoản lỗi đăng nhập lần đầu.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-lg p-6 shadow-lg">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                Bảo mật thông tin?
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Chúng tôi cam kết bảo mật tuyệt đối thông tin khách hàng. Tất cả dữ liệu được mã hóa và lưu trữ an toàn.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
