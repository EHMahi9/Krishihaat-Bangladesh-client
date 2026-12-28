import { clearStoredToken, getStoredToken, syncJwtFromSession } from "./auth-client";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export interface Crop {
  _id: string;
  name: string;
  category: string;
  image: string;
  season: string;
  description: string;
  isActive: boolean;
  createdAt?: string;
}

export interface Batch {
  _id: string;
  cropId: string;
  cropName: string;
  category: string;
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: string;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: "open" | "dispatched" | "delivered" | "cancelled";
  operatorName: string;
  operatorEmail: string;
  farmName: string;
  averageRating?: number;
  reviewCount?: number;
  createdAt?: string;
}

export interface BatchReview {
  buyerName: string;
  rating: number;
  review: string;
  reviewedAt: string;
}

export interface Order {
  _id: string;
  batchId: string;
  batchTitle: string;
  cropName: string;
  image: string;
  harvestDate: string;
  operatorEmail: string;
  farmName: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  deliveryAddress: string;
  deliveryDistrict: string;
  quantityKg: number;
  pricePerKg: number;
  deliveryCharge: number;
  totalAmount: number;
  status: "pending" | "confirmed" | "dispatched" | "delivered" | "failed" | "cancelled";
  paymentStatus: "unpaid" | "paid" | "refund_pending";
  tranId: string;
  rating?: number;
  review?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface PaymentRecord {
  _id: string;
  orderId: string;
  batchId: string;
  tranId: string;
  valId?: string;
  amount: number;
  currency: string;
  status: "VALID" | "FAILED" | "CANCELLED";
  cardType?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt: string;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, ...init } = options;
  const headers = new Headers(init.headers || {});
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const request = () => fetch(API_BASE + path, { ...init, headers, cache: "no-store" });
  const cached = auth ? getStoredToken() : null;
  if (auth) {
    const token = cached || (await syncJwtFromSession()).token;
    if (!token) throw new Error("Please sign in to continue.");
    headers.set("Authorization", "Bearer " + token);
  }

  let res = await request();
  // Only retry a rejected JWT, never a timeout or an ambiguous checkout response.
  if (cached && res.status === 401) {
    if (getStoredToken() === cached) clearStoredToken();
    const { token } = await syncJwtFromSession();
    if (token && (!init.method || init.method === "GET")) {
      headers.set("Authorization", "Bearer " + token);
      res = await request();
    } else if (token) {
      throw new Error("Session refreshed. Please submit again.");
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}
