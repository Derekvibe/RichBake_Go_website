"use client";

import { CalendarClock, MapPin, Phone, ShoppingBag, Wallet } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader, Panel } from "@/components/common/page-header";
import { StatCard, StatGrid } from "@/components/common/stat-card";
import { ErrorState, Spinner } from "@/components/common/states";
import { OrdersTable } from "@/components/orders/orders-table";
import { PreferredTimePanel } from "@/components/reports/preferred-time";
import { errorMessage } from "@/lib/api/client";
import { useAllReps, useCustomer } from "@/lib/api/queries";
import { formatDate, formatNaira, formatNumber } from "@/lib/format";

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const query = useCustomer(id);
  const reps = useAllReps();

  if (query.isPending) return <Spinner />;
  if (query.isError)
    return (
      <Panel>
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch()} />
      </Panel>
    );
  const { customer } = query.data;
  const owner = reps.data?.find((rep) => rep.id === customer.repId);
  const average = customer.orderCount ? Math.round(customer.totalSpent / customer.orderCount) : 0;

  return (
    <>
      <PageHeader
        back={{ href: "/customers", label: "Customers" }}
        title={customer.name}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Phone className="size-3.5" aria-hidden /> {customer.phone}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden /> {customer.address}
            </span>
            <span>
              Served by{" "}
              {owner ? (
                <Link
                  href={`/reps/${owner.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {owner.name} ({owner.repCode})
                </Link>
              ) : (
                "—"
              )}
            </span>
          </span>
        }
      />
      <StatGrid>
        <StatCard label="Total spent" value={formatNaira(customer.totalSpent)} icon={Wallet} />
        <StatCard
          label="Orders"
          value={formatNumber(customer.orderCount)}
          icon={ShoppingBag}
          tone="success"
        />
        <StatCard label="Average order" value={formatNaira(average)} icon={Wallet} tone="muted" />
        <StatCard
          label="Last order"
          value={formatDate(customer.lastOrderAt)}
          hint={`Customer since ${formatDate(customer.createdAt)}`}
          icon={CalendarClock}
          tone="warning"
        />
      </StatGrid>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Order history" className="xl:col-span-2">
          <OrdersTable customerId={customer.id} compact />
        </Panel>
        <Panel title="Usual buying time" description="Completed orders by Lagos hour">
          <div className="p-5">
            <PreferredTimePanel repId={customer.repId} customerId={customer.id} />
          </div>
        </Panel>
      </div>
    </>
  );
}
