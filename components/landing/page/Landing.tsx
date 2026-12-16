import { dreamFontClass } from "@/components/dream/dream-fonts";
import { LandingNav } from "@/components/landing/page/LandingNav";
import {
  Faq,
  FinalCta,
  Founders,
  FromOrganizer,
  Hero,
  HowItWorks,
  LandingFooter,
  LogoStrip,
  Pricing,
  Statement,
  WhyItMatters,
} from "@/components/landing/page/Sections";
import { ValueSection } from "@/components/landing/page/ValueSection";
import { LANDING_PAGE } from "@/lib/copy/landing-page";
import "./landing.css";

/**
 * The public landing page, ported from live.dream.inc: same sections, layout
 * and spacing, drawn in the Dream brand from CLAUDE.md (paper and ink, Dream
 * purple, Bodoni Moda display, Instrument Sans text, 0px cards).
 */
export function Landing(): React.ReactElement {
  return (
    <div className={`lp ${dreamFontClass}`} data-testid="page-landing">
      <a href="#main" className="lp-skip">
        {LANDING_PAGE.skip}
      </a>
      <LandingNav />
      <main id="main">
        <Hero />
        <Statement />
        <LogoStrip />
        <WhyItMatters />
        <HowItWorks />
        <FromOrganizer />
        <ValueSection />
        <Pricing />
        <Founders />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
