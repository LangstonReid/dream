import type { Metadata } from "next";

import { PricingPage } from "@/components/landing/page/PricingPage";
import { PRICING_PAGE } from "@/lib/copy/pricing-page";

export const metadata: Metadata = {
  title: PRICING_PAGE.seo.title,
  description: PRICING_PAGE.seo.description,
};

/** Public pricing. Signed-in visitors can read it too. */
export default function Pricing(): React.ReactElement {
  return <PricingPage />;
}
