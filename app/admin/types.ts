export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  role: "admin" | "staff" | "customer" | "seller";
  status: "active" | "blocked" | "pending";
  balance: number;
  bonusPercentage?: number;
  createdAt: string;
  updatedAt?: string;
  lastLogin?: string;
  totalPurchased?: number;
  totalSpent?: number;
}

export interface AdminTransaction {
  id: string;
  transactionId: string;
  orderCode?: string | number;
  userName: string;
  userEmail?: string;
  type: "deposit" | "withdraw";
  amount: number;
  bonus?: number;
  status: "pending" | "completed" | "failed" | "expired";
  paymentMethod?: "payos" | "manual";
  time: string;
  description?: string;
  note?: string;
}
