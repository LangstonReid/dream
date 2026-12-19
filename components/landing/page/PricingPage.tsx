import { Check, Minus, Plus } from "lucide-react";
import Link from "next/link";

import { dreamFontClass } from "@/components/dream/dream-fonts";
import { DemoEntryButton } from "@/components/landing/page/DemoEntryButton";
import { MarketingNav } from "@/components/landing/page/MarketingNav";
import { FinalCta, LandingFooter } from "@/components/landing/page/Sections";
import { LANDING_PAGE, PRICING } from "@/lib/copy/landing-page";
import { PRICING_PAGE as copy } from "@/lib/copy/pricing-page";
import "./landing.css";

/**
 * The public pricing page. Same nav, type and footer as the landing page, in
 * the Dream brand. Plans come from PRICING so both pages always agree.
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
              {copy.hero.h1Lead}
              <br />
              <em>{copy.hero.h1Accent}</em>
            </h1>
            <p className="lp-lead">{copy.hero.lead}</p>

            <div className="lp-plans pp-plans">
              {PRICING.plans.map((plan) => {
                const featured = plan.id === "community";
                return (
                  <article
                    key={plan.id}
                    className="lp-plan pp-plan"
                    data-featured={featured ? "on" : "off"}
                    data-testid={`card-pricing-${plan.id}`}
                  >
                    <div className="pp-plan__top">
                      <h2 className="lp-eyebrow">{plan.eyebrow}</h2>
                      {featured ? (
                        <span className="pp-badge">{copy.recommended}</span>
                      ) : null}
                    </div>
                    <p className="lp-plan__price">
                      <span>{plan.price}</span>
                      <span>{plan.cadence}</span>
                    </p>
                    <p className="lp-plan__desc">{plan.description}</p>
                    <ul>
                      {plan.includes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <div className="lp-plan__cta">
                      <Link
                        href={plan.href}
                        className={`lp-btn ${featured ? "lp-btn--primary" : "lp-btn--outline"}`}
                        data-testid={`button-pricing-${plan.id}`}
                      >
                        {plan.cta}
                      </Link>
                    </div>
                  </article>
                );
              })}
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
              <a
                href={copy.pilot.href}
                className="lp-btn lp-btn--primary"
                data-testid="button-pricing-pilot"
              >
                {copy.pilot.cta}
              </a>
              <DemoEntryButton
                className="lp-btn lp-btn--outline"
                label={copy.pilot.demo}
                arrow={false}
              />
            </div>
          </div>
        </section>

        <section className="lp-section" aria-labelledby="pp-compare-title">
          <div className="lp-wrap">
            <p className="lp-eyebrow">{copy.compare.eyebrow}</p>
            <h2 id="pp-compare-title" className="lp-h2">
              {copy.compare.h2Lead} <em>{copy.compare.h2Accent}</em>
            </h2>
            <div className="pp-table-wrap">
              <table className="pp-table">
                <thead>
                  <tr>
                    {copy.compare.columns.map((c) => (
                      <th key={c} scope="col">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {copy.compare.rows.map(([label, event, community]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      <Cell value={event} />
                      <Cell value={community} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="pp-note">
              {copy.compare.note}{" "}
              <a href={copy.compare.noteHref}>{copy.compare.noteLink}</a>{" "}
              {copy.compare.noteTail}
            </p>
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

function Cell({ value }: { value: string | boolean }): React.ReactElement {
  if (value === true)
    return (
      <td>
        <Check size={18} className="pp-yes" aria-hidden />
        <span className="sr-only">{copy.compare.yes}</span>
      </td>
    );
  if (value === false)
    return (
      <td>
        <Minus size={18} className="pp-no" aria-hidden />
        <span className="sr-only">{copy.compare.no}</span>
      </td>
    );
  return <td>{value}</td>;
}
