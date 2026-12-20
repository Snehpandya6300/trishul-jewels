import type { Metadata } from "next";
import { PublicCatalog } from "./view";

export const metadata: Metadata = {
  title: "Trishul Jewels · Collection",
  description: "Available jewellery pieces with selling price.",
};

export default function PublicCatalogPage() {
  return <PublicCatalog />;
}
