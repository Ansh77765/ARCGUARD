export type RequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "expired";

export type PaymentType = "protected" | "instant";

export type Category =
  | "freelance"
  | "salary"
  | "shopping"
  | "bills"
  | "rent"
  | "gift"
  | "business"
  | "refund"
  | "other";

export const CATEGORIES: { value: Category; label: string }[] = [
  { value: "freelance", label: "Freelance" },
  { value: "salary", label: "Salary" },
  { value: "shopping", label: "Shopping" },
  { value: "bills", label: "Bills" },
  { value: "rent", label: "Rent" },
  { value: "gift", label: "Gift" },
  { value: "business", label: "Business" },
  { value: "refund", label: "Refund" },
  { value: "other", label: "Other" },
];

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label])
);

export interface PaymentRequestRecord {
  id: number;
  onChainId: number | null;
  senderAddress: string;
  recipientAddress: string;
  amount: string; // decimal string, e.g. "25.00"
  note: string | null;
  status: RequestStatus;
  paymentType: PaymentType;
  category: string | null;
  gasFee: string | null; // decimal string, native gas token (ARC)
  createdAt: string; // ISO timestamp
  expiresAt: string; // ISO timestamp
  txHashCreate: string | null;
  txHashResolve: string | null;
}

export interface ContactRecord {
  id: number;
  ownerAddress: string;
  label: string;
  address: string;
  isFavorite: boolean;
  createdAt: string;
}

export interface WalletRecord {
  address: string;
  label: string | null;
  createdAt: string;
  provider: "ethers" | "circle";
}

export type ExpiryOption = 900 | 3600 | 86400; // 15m, 1h, 24h

export const EXPIRY_LABELS: Record<ExpiryOption, string> = {
  900: "15 minutes",
  3600: "1 hour",
  86400: "24 hours",
};
