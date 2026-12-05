"use client";

import { PageHeader } from "@/components/shared/common";
import { EditFlow } from "@/components/trip/edit-flow";

export default function EditPage() {
  return (
    <div className="pb-6">
      <PageHeader title="Edit booking" subtitle="See the exact price before you agree to anything." back="/more" />
      <EditFlow />
    </div>
  );
}
