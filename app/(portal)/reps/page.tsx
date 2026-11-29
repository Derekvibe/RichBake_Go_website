"use client";

import { ChevronRight, Download, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  FilterBar,
  NativeSelect,
  SearchInput,
  useDebouncedValue,
} from "@/components/common/fields";
import { PageHeader, Panel } from "@/components/common/page-header";
import { Pagination } from "@/components/common/pagination";
import { TableBodyState } from "@/components/common/states";
import { ActivePill, Pill } from "@/components/common/status-badge";
import { CredentialsDialog, RepFormDialog } from "@/components/reps/rep-dialogs";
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
import { useAllReps, useReps } from "@/lib/api/queries";
import { csvNaira, downloadCsv } from "@/lib/csv";
import { formatDate, formatNaira, formatNumber } from "@/lib/format";
import type { Rep } from "@/lib/types";

export default function RepsPage() {
  const [status, setStatus] = useState("active");
  const [area, setArea] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [creating, setCreating] = useState(false);
  const [credentials, setCredentials] = useState<{
    name: string;
    phone: string;
    repCode?: string;
    password: string;
  } | null>(null);
  const q = useDebouncedValue(search.trim());

  const params = { status, area: area || undefined, q: q || undefined, page, limit };
  const reps = useReps(params);
  const allReps = useAllReps();
  const areas = useMemo(
    () =>
      [
        ...new Set(
          (allReps.data ?? [])
            .map((rep) => rep.area)
            .filter((value): value is string => Boolean(value))
        ),
      ].sort(),
    [allReps.data]
  );
  const resetPage =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  async function exportCsv() {
    try {
      const rows = await apiListAll<Rep>("/users", {
        status,
        area: area || undefined,
        q: q || undefined,
        include: "summary",
      });
      downloadCsv(
        `richbake-reps-${status}`,
        [
          "Rep code",
          "Name",
          "Phone",
          "Area",
          "Vehicle reg.",
          "Driver",
          "Status",
          "Revenue today (NGN)",
          "Orders today",
          "Stock units",
          "Created",
        ],
        rows.map((rep) => [
          rep.repCode,
          rep.name,
          rep.phone,
          rep.area,
          rep.vehicleReg,
          rep.driverName,
          rep.isActive ? "Active" : "Inactive",
          csvNaira(rep.todayRevenue),
          rep.todayOrders,
          rep.stockUnits,
          formatDate(rep.createdAt),
        ])
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <>
      <PageHeader
        title="Sales reps"
        description="Create rep accounts, follow their sales and stock, and control access to RichBake Go."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}>
              <Download /> Export
            </Button>
            <Button onClick={() => setCreating(true)}>
              <UserPlus /> Add rep
            </Button>
          </>
        }
      />
      <Panel>
        <FilterBar>
          <SearchInput
            value={search}
            onChange={resetPage(setSearch)}
            placeholder="Search name, phone or rep code"
          />
          <NativeSelect
            value={status}
            onChange={(event) => resetPage(setStatus)(event.target.value)}
            aria-label="Status"
            className="sm:w-40"
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="all">All reps</option>
          </NativeSelect>
          <NativeSelect
            value={area}
            onChange={(event) => resetPage(setArea)(event.target.value)}
            aria-label="Area"
            className="sm:w-44"
          >
            <option value="">All areas</option>
            {areas.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </NativeSelect>
        </FilterBar>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rep</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Area</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Revenue today</TableHead>
              <TableHead className="text-right">Orders today</TableHead>
              <TableHead className="text-right">Stock units</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableBodyState
              columns={8}
              isLoading={reps.isPending}
              error={reps.error}
              onRetry={() => reps.refetch()}
              isEmpty={!reps.data?.items.length}
              empty={{
                title: "No reps found",
                message:
                  q || area
                    ? "Try a different search or filter."
                    : "Add your first sales rep to get started.",
              }}
            >
              {reps.data?.items.map((rep) => (
                <TableRow key={rep.id} className="cursor-pointer">
                  <TableCell>
                    <Link
                      href={`/reps/${rep.id}`}
                      className="block font-semibold hover:text-primary"
                    >
                      {rep.name}
                    </Link>
                    <span className="text-xs text-muted-foreground">{rep.repCode}</span>
                  </TableCell>
                  <TableCell>{rep.phone}</TableCell>
                  <TableCell>
                    {rep.area || <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="space-x-1">
                    <ActivePill active={rep.isActive} />
                    {rep.mustChangePassword ? <Pill tone="warning">Temp password</Pill> : null}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatNaira(rep.todayRevenue)}
                  </TableCell>
                  <TableCell className="text-right">{formatNumber(rep.todayOrders)}</TableCell>
                  <TableCell className="text-right">{formatNumber(rep.stockUnits)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/reps/${rep.id}`}
                      aria-label={`Open ${rep.name}`}
                      className="text-muted-foreground hover:text-primary"
                    >
                      <ChevronRight className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBodyState>
          </TableBody>
        </Table>
        <Pagination
          meta={reps.data?.meta}
          onPageChange={setPage}
          onPageSizeChange={resetPage(setLimit)}
        />
      </Panel>

      <RepFormDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={({ user, temporaryPassword }) => {
          toast.success(`${user.name} was added as ${user.repCode}`);
          setCredentials({
            name: user.name,
            phone: user.phone,
            repCode: user.repCode,
            password: temporaryPassword,
          });
        }}
      />
      <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />
    </>
  );
}
