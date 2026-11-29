"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  FilterBar,
  NativeSelect,
  SearchInput,
  useDebouncedValue,
} from "@/components/common/fields";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiListAll, errorMessage } from "@/lib/api/client";
import { useAllReps, useCustomers } from "@/lib/api/queries";
import { csvNaira, downloadCsv } from "@/lib/csv";
import { formatDate, formatNaira, formatNumber } from "@/lib/format";
import type { Customer } from "@/lib/types";

/** Customers are created and owned by reps; the admin can view and analyse them. */
export function CustomersTable({ repId }: { repId?: string }) {
  const [search, setSearch] = useState("");
  const [rep, setRep] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const q = useDebouncedValue(search.trim());
  const reps = useAllReps();
  const repsById = useMemo(
    () => new Map((reps.data ?? []).map((item) => [item.id, item])),
    [reps.data]
  );

  const filters = { q: q || undefined, repId: repId ?? (rep || undefined), sort };
  const customers = useCustomers({ ...filters, page, limit });
  const showRep = !repId;

  const update =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  async function exportCsv() {
    try {
      const rows = await apiListAll<Customer>("/customers", filters);
      downloadCsv(
        "richbake-customers",
        [
          "Name",
          "Phone",
          "Address",
          "Rep",
          "Rep code",
          "Orders",
          "Total spent (NGN)",
          "Last order",
          "Added",
        ],
        rows.map((customer) => {
          const owner = repsById.get(customer.repId);
          return [
            customer.name,
            customer.phone,
            customer.address,
            owner?.name,
            owner?.repCode,
            customer.orderCount,
            csvNaira(customer.totalSpent),
            formatDate(customer.lastOrderAt),
            formatDate(customer.createdAt),
          ];
        })
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <>
      <FilterBar>
        <SearchInput
          value={search}
          onChange={update(setSearch)}
          placeholder="Search name or phone"
        />
        {showRep ? (
          <NativeSelect
            value={rep}
            onChange={(event) => update(setRep)(event.target.value)}
            aria-label="Sales rep"
            className="sm:w-48"
          >
            <option value="">All reps</option>
            {(reps.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.repCode})
              </option>
            ))}
          </NativeSelect>
        ) : null}
        <NativeSelect
          value={sort}
          onChange={(event) => update(setSort)(event.target.value)}
          aria-label="Sort by"
          className="sm:w-48"
        >
          <option value="recent">Most recent order</option>
          <option value="spent">Highest spend</option>
          <option value="name">Name A–Z</option>
        </NativeSelect>
        <Button variant="outline" onClick={exportCsv} className="sm:ml-auto">
          <Download /> Export
        </Button>
      </FilterBar>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Customer</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Address</TableHead>
            {showRep ? <TableHead>Rep</TableHead> : null}
            <TableHead className="text-right">Orders</TableHead>
            <TableHead className="text-right">Total spent</TableHead>
            <TableHead>Last order</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableBodyState
            columns={showRep ? 7 : 6}
            isLoading={customers.isPending}
            error={customers.error}
            onRetry={() => customers.refetch()}
            isEmpty={!customers.data?.items.length}
            empty={{
              title: "No customers found",
              message: "Customers added by reps in RichBake Go appear here.",
            }}
          >
            {customers.data?.items.map((customer) => {
              const owner = repsById.get(customer.repId);
              return (
                <TableRow key={customer.id}>
                  <TableCell>
                    <Link
                      href={`/customers/${customer.id}`}
                      className="font-semibold hover:text-primary"
                    >
                      {customer.name}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{customer.phone}</TableCell>
                  <TableCell className="max-w-56 truncate" title={customer.address}>
                    {customer.address}
                  </TableCell>
                  {showRep ? (
                    <TableCell>
                      {owner ? (
                        <Link href={`/reps/${owner.id}`} className="hover:text-primary">
                          {owner.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  ) : null}
                  <TableCell className="text-right">{formatNumber(customer.orderCount)}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatNaira(customer.totalSpent)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(customer.lastOrderAt)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBodyState>
        </TableBody>
      </Table>
      <Pagination
        meta={customers.data?.meta}
        onPageChange={setPage}
        onPageSizeChange={update(setLimit)}
      />
    </>
  );
}
