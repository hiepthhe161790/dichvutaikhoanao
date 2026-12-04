"use client";

import { Badge } from "@/app/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { Percent } from "lucide-react";

interface Promotion {
  id: number;
  minAmount: number;
  bonus: string;
  highlight?: boolean;
}

const promotions: Promotion[] = [
  { id: 1, minAmount: 100000, bonus: "1%" },
  { id: 2, minAmount: 500000, bonus: "1.5%" },
  { id: 3, minAmount: 1000000, bonus: "2%", highlight: true },
  { id: 4, minAmount: 5000000, bonus: "3%", highlight: true },
  { id: 5, minAmount: 10000000, bonus: "5%", highlight: true },
];

export function PromotionTable() {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Percent className="h-4 w-4 text-[#059669]" strokeWidth={1.75} />
          <h3 className="text-sm font-bold text-[#0F172A]">Mốc thưởng khuyến mãi nạp tiền</h3>
        </div>
        <span className="text-xs text-[#475569]">Cộng tự động vào ví</span>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">Mốc</TableHead>
            <TableHead>Số tiền nạp tối thiểu</TableHead>
            <TableHead className="text-right">Thưởng cộng thêm</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {promotions.map((promo) => (
            <TableRow key={promo.id}>
              <TableCell className="font-mono text-xs text-[#475569] tabular-nums">
                #{promo.id}
              </TableCell>
              <TableCell className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                ≥ {promo.minAmount.toLocaleString("vi-VN")}đ
              </TableCell>
              <TableCell className="text-right">
                <Badge
                  variant={promo.highlight ? "success" : "secondary"}
                  className="font-mono tabular-nums"
                >
                  +{promo.bonus}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-xs text-[#475569]">
        Ví dụ: Nạp <strong className="font-mono text-[#0F172A] tabular-nums">1.000.000đ</strong> nhận thêm{" "}
        <strong className="font-mono text-[#059669] tabular-nums">+20.000đ</strong>, tổng cộng{" "}
        <strong className="font-mono text-[#0F172A] tabular-nums">1.020.000đ</strong> vào số dư ví.
      </div>
    </div>
  );
}
