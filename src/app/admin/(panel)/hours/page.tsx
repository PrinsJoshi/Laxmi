import type { Metadata } from "next";
import { HoursEditor } from "@/components/admin/hours-editor";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";
import { nowIST } from "@/lib/time";

export const metadata: Metadata = { title: "Hours & rules" };

export default async function AdminHoursPage() {
  await requireAdmin();
  const s = await getSettingsFresh();
  return (
    <>
      <PageHeader title="Hours & rules" description="Opening hours, holidays and how bookings behave. Tuesday stays closed." />
      <HoursEditor hours={s.hours} holidays={s.holidays} rules={s.rules} today={nowIST().date} />
    </>
  );
}
