import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
});

export interface AppUser {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  image?: string;
  role: "user" | "operator" | "admin";
  phone?: string;
  district?: string;
  address?: string;
  farmName?: string;
  farmBio?: string;
  isVerified?: boolean;
}

const TOKEN_KEY = "krishihaat_jwt";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  // This only schedules refresh. The API validates the signature and live session.
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp, sid } = JSON.parse(atob(payload));
    if (sid && exp * 1000 > Date.now() + 30000) return token;
  } catch {
    // Replace malformed or legacy tokens from the current session.
  }
  clearStoredToken();
  return null;
}

export function setStoredToken(token: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearStoredToken() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function syncJwtFromSession(): Promise<{ token: string | null; user: AppUser | null }> {
  try {
    const res = await fetch("/api/session/token", { credentials: "include" });
    if (!res.ok) {
      if (res.status === 401) clearStoredToken();
      return { token: null, user: null };
    }
    const data = await res.json();
    if (data?.token) {
      setStoredToken(data.token);
    }
    return { token: data.token || null, user: data.user || null };
  } catch {
    return { token: null, user: null };
  }
}

export function getDashboardPath(role?: string) {
  if (role === "admin") return "/dashboard/admin";
  if (role === "operator") return "/dashboard/operator";
  return "/dashboard/user";
}
