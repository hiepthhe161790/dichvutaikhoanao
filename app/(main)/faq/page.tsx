import { connectDB } from "@/lib/db";
import FAQ from "@/lib/models/FAQ";
import FAQClient from "./FAQClient";

// Incremental Static Regeneration (ISR) - Lưu cache trang tĩnh 30 giây để tối ưu tốc độ tải trang
export const revalidate = 30;
export const dynamic = "force-dynamic";

export default async function FAQPage() {
  try {
    await connectDB();

    const faqsRaw = await FAQ.find({ isActive: true })
      .sort({ order: 1, createdAt: -1 })
      .lean();

    const faqs = JSON.parse(JSON.stringify(faqsRaw));

    const groupedFaqs = faqs.reduce((acc: any, faq: any) => {
      if (!acc[faq.category]) {
        acc[faq.category] = [];
      }
      acc[faq.category].push({
        id: faq._id,
        question: faq.question,
        answer: faq.answer,
        category: faq.category,
        order: faq.order,
      });
      return acc;
    }, {});

    return <FAQClient initialFaqData={groupedFaqs} />;
  } catch (error) {
    console.error("FAQPage error:", error);
    return <FAQClient initialFaqData={{}} />;
  }
}
