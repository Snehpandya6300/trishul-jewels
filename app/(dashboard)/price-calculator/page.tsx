"use client";

import { CalculatorWorkbench } from "@/components/calculator";
import { PageHeader } from "@/components/ui";

export default function PriceCalculatorPage() {
  return (
    <div className="animate-fadeUp">
      <PageHeader
        eyebrow="Pricing Studio"
        title="Price worksheet"
        description="Set the MRP and the selling price for any piece. That is all a price needs."
      />
      <CalculatorWorkbench mode="jewellery" />
    </div>
  );
}
