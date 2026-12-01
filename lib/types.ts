/** Shapes returned by the RichBake API (backend/api). Money values are integers in kobo. */

export type Role = "admin" | "rep";
export type Ref = {
  id: string;
  name?: string;
  repCode?: string;
  phone?: string;
  address?: string;
  vehicleReg?: string;
  role?: Role;
};

export type Me = {
  id: string;
  role: Role;
  name: string;
  phone: string;
  mustChangePassword: boolean;
  createdAt?: string;
};

export type Rep = {
  id: string;
  name: string;
  phone: string;
  repCode: string;
  area?: string;
  vehicleReg?: string;
  driverName?: string;
  isActive: boolean;
  mustChangePassword?: boolean;
  createdAt?: string;
  todayRevenue?: number;
  todayOrders?: number;
  stockUnits?: number;
};

export type RepDetail = Rep & {
  customerCount: number;
  stock: { productId: { id: string; name: string; unitPrice: number } | null; quantity: number }[];
  summary: {
    todayRevenue: number;
    todayOrders: number;
    weekRevenue: number;
    monthRevenue: number;
    stockUnits: number;
    lastOrderAt: string | null;
  };
};

export type Product = {
  id: string;
  name: string;
  unitPrice: number;
  imageUrl?: string;
  warehouseStock: number;
  lowStockThreshold: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type WarehouseRow = {
  productId: string;
  name: string;
  imageUrl?: string;
  isActive: boolean;
  warehouseStock: number;
  lowStockThreshold: number;
  isLow: boolean;
};

export type RepStockSummary = {
  repId: string;
  totalUnits: number;
  items: {
    productId: string;
    name: string;
    imageUrl?: string;
    unitPrice: number;
    quantity: number;
    lowStockThreshold: number;
    isLow: boolean;
  }[];
};

export type LowStock = {
  warehouse: { productId: string; name: string; warehouseStock: number; threshold: number }[];
  reps: { rep: Ref; product: { id: string; name: string }; quantity: number; threshold: number }[];
};

export type MovementType =
  | "RESTOCK"
  | "ISSUE_TO_REP"
  | "SALE"
  | "CANCEL_RETURN"
  | "RETURN_TO_WAREHOUSE"
  | "ADJUSTMENT";

export type StockMovement = {
  id: string;
  type: MovementType;
  productId: Ref | null;
  repId?: Ref | null;
  quantity: number;
  orderId?: string;
  performedBy: Ref | null;
  note?: string;
  createdAt: string;
};

export type Customer = {
  id: string;
  repId: string;
  name: string;
  phone: string;
  address: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt?: string;
  createdAt?: string;
};

export type OrderStatus = "COMPLETED" | "CANCELLED";
export type PaymentMethod = "cash" | "transfer" | "credit";
export type OrderItem = {
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
  lineTotal: number;
};

export type Order = {
  id: string;
  orderNo: string;
  receiptNo: string;
  status: OrderStatus;
  total: number;
  items: OrderItem[];
  paymentMethod: PaymentMethod;
  note?: string;
  placedAt: string;
  cancelledAt?: string;
  cancelReason?: string;
  cancelledBy?: Ref | string | null;
  customerId: Ref | null;
  repId: Ref | null;
  createdAt?: string;
};

export type Receipt = {
  orderNo: string;
  receiptNo: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  business: { name: string; phone: string; address: string };
  rep: { name?: string; repCode?: string; vehicleReg?: string };
  customer: { name?: string; phone?: string; address?: string };
  items: OrderItem[];
  total: number;
  note?: string;
  placedAt: string;
  cancelledAt?: string;
  cancelReason?: string;
};

export type ReceiptBookStatus = "ACTIVE" | "FULL" | "VOIDED";
export type ReceiptBook = {
  id: string;
  repId: Ref | null;
  prefix: string;
  startNo: number;
  endNo: number;
  nextNo: number;
  usedCount: number;
  remaining: number;
  status: ReceiptBookStatus;
  assignedAt: string;
  voidReason?: string;
};

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  linkType?: string;
  linkId?: string;
  readAt?: string;
  createdAt: string;
};

export type Period = "today" | "week" | "month" | "year" | "all" | "custom";
export type GroupBy = "hour" | "day" | "week" | "month";

export type SalesReport = {
  period: { from: string | null; to: string; label: Period; groupBy: GroupBy };
  totals: {
    revenue: number;
    orders: number;
    units: number;
    cancelledOrders: number;
    averageOrderValue: number;
  };
  series: { key: string; revenue: number; orders: number }[];
  byProduct: { productId: string; name: string; units: number; revenue: number }[];
};

export type Leaderboard = {
  period: Period;
  metric: "revenue" | "orders" | "units";
  items: { rank: number; rep: Ref; revenue: number; orders: number; units: number }[];
};
export type TopProducts = {
  period: Period;
  items: { productId: string; name: string; units: number; revenue: number }[];
};
export type TopCustomers = {
  items: {
    rank: number;
    customer: Ref;
    rep: Ref | null;
    orders: number;
    totalSpent: number;
    lastOrderAt?: string;
  }[];
};

export type PreferredTime = {
  customerId: string | null;
  sampleSize: number;
  enoughData: boolean;
  hours: { hour: number; orders: number }[];
  topWindow: { startHour: number; endHour: number; orders: number; label: string };
  buckets: { morning: number; afternoon: number; evening: number; night: number };
};

export type Dashboard = {
  today: {
    revenue: number;
    orders: number;
    units: number;
    cancelledOrders: number;
    activeReps: number;
  };
  trend: { date: string; revenue: number; orders: number }[];
  topRepToday: { rep: Ref; revenue: number } | null;
  lowStockCount: number;
  recentCancelled: Order[];
};

export type NotificationPreferences = Record<
  | "orderCancelled"
  | "stockIssued"
  | "lowStock"
  | "receiptBookLow"
  | "dailySummary"
  | "newOrder"
  | "accountAlerts"
  | "stockRequests",
  boolean
>;

/** Where all stock is. `byRep` maps a rep id to the units that rep holds. */
export type StockOverview = {
  reps: { id: string; name: string; repCode?: string; isActive: boolean }[];
  items: {
    productId: string;
    name: string;
    isActive: boolean;
    lowStockThreshold: number;
    warehouse: number;
    byRep: Record<string, number>;
    withReps: number;
    total: number;
  }[];
};

export type StockRequest = {
  id: string;
  status: "PENDING" | "FULFILLED" | "DECLINED" | "WITHDRAWN";
  note?: string;
  responseNote?: string;
  createdAt: string;
  handledAt?: string;
  rep: { id: string; name?: string; repCode?: string } | null;
  handledBy: { id: string; name?: string } | null;
  items: { productId: string; name: string; quantity: number; issuedQuantity?: number }[];
};
