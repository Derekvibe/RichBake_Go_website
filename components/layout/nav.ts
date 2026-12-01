import {
  Activity,
  BarChart3,
  Bell,
  BookOpenCheck,
  ClipboardList,
  LayoutDashboard,
  Package,
  ReceiptText,
  Users,
  UserRound,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { name: string; href: string; icon: LucideIcon };

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  { title: "Overview", items: [{ name: "Dashboard", href: "/", icon: LayoutDashboard }] },
  {
    title: "Sales",
    items: [
      { name: "Orders", href: "/orders", icon: ReceiptText },
      { name: "Customers", href: "/customers", icon: UserRound },
      { name: "Sales reps", href: "/reps", icon: Users },
      { name: "Reports", href: "/reports", icon: BarChart3 },
    ],
  },
  {
    title: "Stock",
    items: [
      { name: "Products", href: "/products", icon: Package },
      { name: "Inventory", href: "/inventory", icon: Warehouse },
      { name: "Stock requests", href: "/stock-requests", icon: ClipboardList },
      { name: "Receipt books", href: "/receipt-books", icon: BookOpenCheck },
    ],
  },
  {
    title: "Monitoring",
    items: [
      { name: "Activity", href: "/activity", icon: Activity },
      { name: "Notifications", href: "/notifications", icon: Bell },
    ],
  },
];

export const isActivePath = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

export function pageTitle(pathname: string) {
  for (const section of NAV_SECTIONS)
    for (const item of section.items) if (isActivePath(pathname, item.href)) return item.name;
  return "RichBake Admin";
}
