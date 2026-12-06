import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { StaffEditor } from "@/components/admin/staff-editor";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Staff" };

export default async function AdminStaffPage() {
  await requireAdmin();
  const { staff } = await getSettingsFresh();
  return (
    <>
      <PageHeader title="Staff" description="Add your barbers and their weekly days off. Customers are never asked to choose - a free barber is assigned automatically." />
      <StaffEditor initial={staff} />
    </>
  );
}
