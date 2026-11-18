"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon, ChevronUpIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";

const FAQ_CATEGORY_LABELS: Record<string, string> = {
  general: "Câu hỏi chung",
  payment: "Thanh toán & Nạp tiền",
  orders: "Đơn hàng & Nhận tài khoản",
  order: "Đơn hàng & Nhận tài khoản",
  account: "Tài khoản & Bảo mật",
  warranty: "Chính sách bảo hành",
  technical: "Hỗ trợ kỹ thuật",
};

interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  order: number;
}

interface FAQData {
  [category: string]: FAQItem[];
}

interface FAQClientProps {
  initialFaqData: FAQData;
}

export default function FAQClient({ initialFaqData }: FAQClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const toggleExpanded = (id: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedItems(newExpanded);
  };

  const filteredFaqData = Object.keys(initialFaqData).reduce((acc, category) => {
    const filteredItems = initialFaqData[category].filter(
      (item) =>
        item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.answer.toLowerCase().includes(searchQuery.toLowerCase())
    );
    if (filteredItems.length > 0) {
      acc[category] = filteredItems;
    }
    return acc;
  }, {} as FAQData);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-slate-900 dark:to-slate-800 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Câu hỏi thường gặp
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-400 mb-8">
            Tìm hiểu thêm về dịch vụ của chúng tôi
          </p>

          {/* Search */}
          <div className="relative max-w-md mx-auto">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Tìm kiếm câu hỏi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* FAQ Content */}
        {Object.keys(filteredFaqData).length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">
              {searchQuery ? "Không tìm thấy câu hỏi phù hợp" : "Chưa có câu hỏi nào"}
            </p>
          </div>
        ) : (
          Object.keys(filteredFaqData).map((category) => (
            <div key={category} className="mb-8">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                {FAQ_CATEGORY_LABELS[category.toLowerCase()] || category}
              </h2>

              <div className="space-y-4">
                {filteredFaqData[category].map((item) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden"
                  >
                    <button
                      onClick={() => toggleExpanded(item.id)}
                      className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors"
                    >
                      <span className="text-gray-900 dark:text-gray-100 font-medium">
                        {item.question}
                      </span>
                      {expandedItems.has(item.id) ? (
                        <ChevronUpIcon className="w-5 h-5 text-gray-500" />
                      ) : (
                        <ChevronDownIcon className="w-5 h-5 text-gray-500" />
                      )}
                    </button>

                    {expandedItems.has(item.id) && (
                      <div className="px-6 pb-4">
                        <div className="border-t border-gray-200 dark:border-slate-700 pt-4">
                          <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
                            {item.answer}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}

        {/* Contact Info */}
        <div className="mt-12 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6 text-center">
          <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-2">
            Vẫn cần hỗ trợ?
          </h3>
          <p className="text-blue-800 dark:text-blue-300 mb-4">
            Nếu bạn không tìm thấy câu trả lời cho câu hỏi của mình, hãy liên hệ với chúng tôi.
          </p>
          <Link
            href="/contact"
            className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition"
          >
            Liên hệ hỗ trợ
          </Link>
        </div>
      </div>
    </div>
  );
}
