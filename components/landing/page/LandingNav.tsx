"use client";

import { useEffect, useState } from "react";
import { landingEvent } from "@/components/landing/page/analytics";
import { MarketingNav } from "@/components/landing/page/MarketingNav";
import { scrollToId } from "@/components/landing/page/scroll";

export function LandingNav() {
  const [productActive, setProductActive] = useState(false);
  useEffect(() => {
    const target = document.querySelector("#how");
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setProductActive(entry.isIntersecting);
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return (
    <MarketingNav
      testId="landing-nav"
      productHref="#how"
      productActive={productActive}
      onNavigate={(label) =>
        landingEvent("cta_click", { label, location: "nav" })
      }
      onProductClick={(event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        )
          return;
        event.preventDefault();
        // Let the inline mobile menu close before measuring the section.
        requestAnimationFrame(() => scrollToId("how"));
      }}
    />
  );
}
