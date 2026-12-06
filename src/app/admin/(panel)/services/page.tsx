import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { ServicesEditor } from "@/components/admin/services-editor";
import { requireAdmin } from "@/lib/auth";
import { getSettingsFresh } from "@/lib/settings";

export const metadata: Metadata = { title: "Services & prices" };

export default async function AdminServicesPage() {
  await requireAdmin();
  const { services } = await getSettingsFresh();
  return (
    <>
      <PageHeader title="Services & prices" description="Edit what you offer, the price and how long it takes. The order here is the order on the website." />
      <ServicesEditor initial={services} />
    </>
  );
}
