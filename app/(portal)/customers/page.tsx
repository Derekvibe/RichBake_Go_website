"use client";

import { PageHeader, Panel } from "@/components/common/page-header";
import { CustomersTable } from "@/components/customers/customers-table";

export default function CustomersPage() {
  return (
    <>
      <PageHeader
        title="Customers"
        description="Customers are added by sales reps in RichBake Go. Each customer belongs to the rep who serves them."
      />
      <Panel>
        <CustomersTable />
      </Panel>
    </>
  );
}
