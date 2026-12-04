"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Search, HelpCircle, MessageSquare } from "lucide-react";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
import { EmptyState } from "@/app/components/ui/empty-state";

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

  const categoryKeys = Object.keys(filteredFaqData);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">Câu hỏi thường gặp (FAQ)</h1>
          <p className="mt-0.5 text-xs text-[#475569]">
            Giải đáp nhanh về nạp ví, xuất tài khoản, thời gian xử lý đơn và bảo hành.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]"
            strokeWidth={1.75}
          />
          <Input
            type="text"
            placeholder="Tìm câu hỏi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* FAQ Accordion Groups */}
      {categoryKeys.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title={searchQuery ? "Không tìm thấy câu hỏi phù hợp" : "Chưa có mục hỏi đáp nào"}
          description="Bạn có thể thử từ khóa khác hoặc gửi phiếu yêu cầu hỗ trợ trực tiếp."
          action={
            searchQuery ? (
              <Button variant="outline" onClick={() => setSearchQuery("")}>
                Xóa từ khóa tìm kiếm
              </Button>
            ) : (
              <Button asChild>
                <Link href="/contact">Gửi phiếu hỗ trợ</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          {categoryKeys.map((category) => (
            <section key={category} className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#0F172A]">
                {FAQ_CATEGORY_LABELS[category.toLowerCase()] || category}
              </h2>

              <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                {filteredFaqData[category].map((item) => {
                  const isOpen = expandedItems.has(item.id);
                  return (
                    <div key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleExpanded(item.id)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[#F8FAFC] transition-colors"
                      >
                        <span className="text-sm font-medium text-[#0F172A]">{item.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#475569] transition-transform duration-150 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                          strokeWidth={1.75}
                        />
                      </button>

                      {isOpen && (
                        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 text-xs text-[#475569] leading-relaxed whitespace-pre-line">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Support Footer Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A]">Chưa tìm thấy câu trả lời?</h3>
          <p className="mt-0.5 text-xs text-[#475569]">
            Gửi yêu cầu trực tiếp để đội ngũ vận hành kiểm tra và phản hồi cho bạn.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/contact">
            <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
            Liên hệ hỗ trợ
          </Link>
        </Button>
      </div>
    </div>
  );
}
