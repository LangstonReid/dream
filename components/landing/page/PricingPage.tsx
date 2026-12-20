import { ArrowRight, Check, Plus } from "lucide-react";
import Link from "next/link";

import { dreamFontClass } from "@/components/dream/dream-fonts";
import { DemoEntryButton } from "@/components/landing/page/DemoEntryButton";
import { MarketingNav } from "@/components/landing/page/MarketingNav";
import { PriceCalculator } from "@/components/landing/page/PriceCalculator";
import { FinalCta, LandingFooter } from "@/components/landing/page/Sections";
import { CONTACT_ROUTES } from "@/lib/copy/contact-routes";
import { LANDING_PAGE } from "@/lib/copy/landing-page";
import { PRICING_PAGE as copy } from "@/lib/copy/pricing-page";
import {
  BANDS,
  bandLabel,
  contactForPlan,
  type PlanId,
  staffTimeSaved,
  usd,
  usdEach,
} from "@/lib/pricing/plans";
import "./landing.css";

/**
 * The public pricing page: a size calculator, the two plans with every size
 * and price, what's included, and the questions hosts ask before buying.
 * Prices come from lib/pricing/plans.ts.
 */
export function PricingPage(): React.ReactElement {
  return (
    <div className={`lp ${dreamFontClass}`} data-testid="page-pricing">
      <a href="#main" className="lp-skip">
        {LANDING_PAGE.skip}
      </a>
      <MarketingNav testId="pricing-nav" pricingActive />
      <main id="main">
        <section className="lp-section pp-hero" aria-labelledby="pp-title">
          <div className="lp-wrap">
            <p className="lp-eyebrow">{copy.hero.eyebrow}</p>
            <h1 id="pp-title" className="lp-h1">
              {copy.hero.h1Lead} <em>{copy.hero.h1Accent}</em>
            </h1>
            <p className="lp-lead">{copy.hero.lead}</p>

            <section className="pp-value" aria-labelledby="pp-value-title">
              <p className="lp-eyebrow">{copy.value.eyebrow}</p>
              <h2 id="pp-value-title" className="pp-value__title">
                {copy.value.title}
              </h2>
              <ul className="pp-value__grid">
                {copy.value.pillars.map((p) => (
                  <li key={p.title}>
                    <p className="pp-value__name">{p.title}</p>
                    <p className="pp-value__body">{p.body}</p>
                  </li>
                ))}
              </ul>
            </section>

            <PriceCalculator />

            <div className="lp-plans pp-plans">
              {(["event", "community"] as const).map((id) => (
                <PlanCard key={id} id={id} />
              ))}
            </div>
            <p className="pp-method">{copy.bands.method}</p>

            <div className="pp-enterprise">
              <div>
                <p className="pp-enterprise__title">{copy.enterprise.title}</p>
                <p className="pp-enterprise__body">{copy.enterprise.body}</p>
              </div>
              <Link
                href={copy.enterprise.href}
                className="lp-btn lp-btn--outline"
              >
                {copy.enterprise.cta}
              </Link>
            </div>
          </div>
        </section>

        <section className="pp-pilot" aria-labelledby="pp-pilot-title">
          <div className="lp-wrap pp-pilot__inner">
            <div>
              <p className="lp-eyebrow">{copy.pilot.eyebrow}</p>
              <h2 id="pp-pilot-title" className="lp-h3 pp-pilot__title">
                {copy.pilot.title}
              </h2>
              <p className="lp-body pp-pilot__body">{copy.pilot.body}</p>
            </div>
            <div className="pp-pilot__ctas">
              <Link
                href={copy.pilot.href}
                className="lp-btn lp-btn--primary"
                data-testid="button-pricing-pilot"
              >
                {copy.pilot.cta}
              </Link>
              <DemoEntryButton
                className="lp-btn lp-btn--outline"
                label={copy.pilot.demo}
                arrow={false}
              />
            </div>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="pp-included-title">
          <div className="lp-wrap">
            <p className="lp-eyebrow">{copy.included.eyebrow}</p>
            <h2 id="pp-included-title" className="lp-h2">
              {copy.included.title}
            </h2>
            <ul className="pp-included">
              {copy.included.items.map((item) => (
                <li key={item}>
                  <Check size={18} className="pp-yes" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          className="lp-section pp-faq"
          aria-labelledby="pp-faq-title"
          data-testid="section-pricing-faq"
        >
          <div className="lp-wrap lp-faq__grid">
            <div>
              <p className="lp-eyebrow">{copy.faq.eyebrow}</p>
              <h2 id="pp-faq-title" className="lp-h2">
                {copy.faq.h2}
              </h2>
              <Link
                href={CONTACT_ROUTES.page}
                className="lp-btn lp-btn--outline pp-faq__cta"
              >
                {copy.faq.contactCta}
              </Link>
            </div>
            <div className="lp-faq__list">
              {copy.faq.items.map((item, i) => (
                <details
                  key={item.id}
                  id={item.id}
                  className="lp-faq__item"
                  name="pricing-faq"
                  open={i === 0}
                >
                  <summary>
                    {item.q}
                    <Plus size={18} className="lp-faq__icon" aria-hidden />
                  </summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}

function PlanCard({ id }: { id: PlanId }): React.ReactElement {
  const plan = copy.plans[id];
  const bands = BANDS[id];
  const featured = id === "community";
  const rows = [...bands, null];
  return (
    <article
      className="lp-plan pp-plan"
      data-featured={featured ? "on" : "off"}
      data-testid={`card-pricing-${id}`}
    >
      <div className="pp-plan__top">
        <h2 className="lp-eyebrow">{plan.eyebrow}</h2>
        {featured ? (
          <span className="pp-badge">{copy.plans.community.recommended}</span>
        ) : null}
      </div>
      <p className="pp-plan__title">{plan.title}</p>
      <p className="lp-plan__price">
        <span className="pp-plan__from">{plan.from}</span>
        <span className="pp-plan__amount">{usd(bands[0].price)}</span>
        <span>{plan.cadence}</span>
      </p>
      <div className="pp-bands">
        <div className="pp-bands__row pp-bands__head" aria-hidden="true">
          <span>{plan.sizes}</span>
          <span>{plan.price}</span>
          <span className="pp-bands__per">{plan.perPerson}</span>
          <span>{plan.saves}</span>
        </div>
        {rows.map((band) => (
          <Link
            key={band?.upTo ?? "custom"}
            href={contactForPlan(id, band)}
            className="pp-bands__row pp-bands__link"
            aria-label={
              band
                ? copy.bands.rowLabel(
                    bandLabel(id, band),
                    usd(band.price),
                    usd(staffTimeSaved(id, band.upTo)),
                  )
                : copy.bands.customLabel(bandLabel(id, band))
            }
          >
            <span>{bandLabel(id, band)}</span>
            <span className="pp-bands__price">
              {band ? usd(band.price) : plan.custom}
            </span>
            <span className="pp-bands__per">
              {band ? usdEach(band.price / band.upTo) : ""}
            </span>
            <span className="pp-bands__saves">
              {band ? `~${usd(staffTimeSaved(id, band.upTo))}` : ""}
              <ArrowRight size={14} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
      <p className="pp-plan__hint">{copy.bands.tapHint}</p>
      {id === "community" ? (
        <p className="pp-plan__note">{copy.plans.community.yearly}</p>
      ) : null}
      <div className="lp-plan__cta">
        <Link
          href={contactForPlan(id, bands[0]).replace(/&size=[^&]*/, "")}
          className={`lp-btn ${featured ? "lp-btn--primary" : "lp-btn--outline"}`}
          data-testid={`button-pricing-${id}`}
        >
          {plan.cta}
        </Link>
      </div>
    </article>
  );
}
