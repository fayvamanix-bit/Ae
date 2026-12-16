export interface Shop { id: string; name: string; city: string | null }
export interface Product {
  id: string; shopId: string; name: string; category: string;
  costCents: number; priceCents: number; stock: number; lowStockAt: number;
}
export interface SaleSummary {
  id: string; shopId: string; totalCents: number; paidCents: number;
  method: string; createdAt: string; itemCount: number;
}
export interface Expense { id: string; shopId: string; label: string; category: string; amountCents: number; createdAt: string }
export interface AlertItem { id: string; level: string; title: string; detail: string; createdAt: string }
export interface AuditItem { id: string; action: string; detail: string; createdAt: string }

export interface DashboardState {
  mode: "demo" | "database";
  shops: Shop[];
  products: Product[];
  sales: SaleSummary[];
  expenses: Expense[];
  alerts: AlertItem[];
  audit: AuditItem[];
  kpis: {
    revenueCents: number; cogsCents: number; expensesCents: number;
    profitCents: number; salesCount: number; lowStockCount: number;
    receivablesCents: number;
  };
}
