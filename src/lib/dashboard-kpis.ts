import { formatMoney, localDate } from "@/lib/utils";
import type { DashboardSummary, OperatingModel } from "@/types/database";
import type { Project, Task } from "@/types/dashboard";

export interface Kpi {
  label: string;
  value: string;
  detail: string;
  /** The screen that explains the number. */
  tab: string;
}

type CardKey = "sales" | "orders" | "stock" | "cod" | "expenses" | "branches" | "integrations";

// What each type of business looks at first.
const ORDER: Record<OperatingModel | "default", CardKey[]> = {
  online_only: ["sales", "orders", "stock", "cod", "expenses"],
  physical_retail: ["sales", "branches", "stock", "orders", "expenses"],
  hybrid: ["sales", "orders", "branches", "stock", "cod", "expenses"],
  enterprise: ["sales", "branches", "integrations", "orders", "stock", "expenses"],
  default: ["sales", "orders", "stock", "expenses"],
};

/**
 * Four or eight cards. A business card appears only when the user may see the
 * numbers and the business has used that part of ASTRO, so an unused module
 * never shows an empty zero. Work cards fill the rest.
 */
export function buildKpis(
  summary: DashboardSummary | null,
  projects: Project[],
  tasks: Task[],
  currency: string
): Kpi[] {
  const { orders, expenses, inventory, locations, integrations } = summary || {
    orders: null, expenses: null, inventory: null, locations: null, integrations: null,
  };
  const best = locations?.[0];
  const cards: Record<CardKey, Kpi | false> = {
    sales: Boolean(orders?.ever) && {
      label: "Sales",
      value: formatMoney(Number(orders?.value), currency),
      detail: "Last 30 days, without cancelled orders",
      tab: "Orders",
    },
    orders: Boolean(orders?.ever) && {
      label: "Orders",
      value: String(orders?.count),
      detail: `${orders?.delivered} delivered, last 30 days`,
      tab: "Orders",
    },
    stock: Boolean(inventory?.tracked) && {
      label: "Low Stock",
      value: String(inventory?.low),
      detail: `Of ${inventory?.tracked} stock records`,
      tab: "Catalog",
    },
    cod: Number(orders?.outstanding_cod) > 0 && {
      label: "Unpaid Cash on Delivery",
      value: formatMoney(Number(orders?.outstanding_cod), currency),
      detail: "Orders from the last 30 days",
      tab: "Orders",
    },
    expenses: Boolean(expenses?.ever) && {
      label: "Expenses",
      value: formatMoney(Number(expenses?.total), currency),
      detail: "Last 30 days",
      tab: "Finance",
    },
    branches: Boolean(best) && {
      label: "Locations",
      value: String(locations?.length),
      detail: best && Number(best.value) > 0 ? `Most sales: ${best.name}` : "No sales by location yet",
      tab: "Orders",
    },
    integrations: Boolean(integrations?.total) && {
      label: "Data Sources",
      value: String(integrations?.total),
      detail: integrations?.failing ? `${integrations.failing} need attention` : "No errors reported",
      tab: "Integrations",
    },
  };

  const open = tasks.filter((t) => !t.completed);
  const overdue = open.filter((t) => t.dueDate !== null && t.dueDate < localDate()).length;
  const completed = projects.filter((p) => p.storedStatus === "Completed").length;
  const work: Kpi[] = [
    { label: "Active Projects", value: String(projects.length - completed), detail: `${completed} completed`, tab: "Projects" },
    { label: "Open Tasks", value: String(open.length), detail: `${open.filter((t) => t.status === "In Progress").length} in progress`, tab: "Tasks" },
    { label: "Overdue Tasks", value: String(overdue), detail: overdue ? "Past their due date" : "Nothing is late", tab: "Tasks" },
    { label: "Completed Tasks", value: String(tasks.length - open.length), detail: "Last 90 days", tab: "Tasks" },
  ];

  const business = ORDER[summary?.operating_model || "default"].map((key) => cards[key]).filter((c): c is Kpi => c !== false);
  const all = [...business, ...work];
  return all.slice(0, all.length >= 8 ? 8 : 4);
}
