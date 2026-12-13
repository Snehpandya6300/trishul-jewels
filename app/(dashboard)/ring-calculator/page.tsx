"use client";

import { CalculatorWorkbench } from "@/components/calculator";
import { PageHeader } from "@/components/ui";

export default function RingCalculatorPage() {
  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Ring Atelier"
        title="Ring price"
        description="Set the MRP and selling price for a ring, then save it straight to inventory."
      />
      <CalculatorWorkbench mode="ring" />
    </div>
  );
}
