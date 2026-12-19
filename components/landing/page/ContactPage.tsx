import { Mail } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { dreamFontClass } from "@/components/dream/dream-fonts";
import { ContactForm } from "@/components/landing/page/ContactForm";
import { MarketingNav } from "@/components/landing/page/MarketingNav";
import { LandingFooter } from "@/components/landing/page/Sections";
import { contact } from "@/lib/copy/contact";
import { LANDING_PAGE, ROUTES } from "@/lib/copy/landing-page";
import "./landing.css";

/** The public contact page: the form, and the other ways to reach us. */
export function ContactPage(): React.ReactElement {
  const a = contact.aside;
  return (
    <div className={`lp ${dreamFontClass}`} data-testid="page-contact">
      <a href="#main" className="lp-skip">
        {LANDING_PAGE.skip}
      </a>
      <MarketingNav testId="contact-nav" />
      <main id="main">
        <section className="lp-section ct-hero" aria-labelledby="ct-title">
          <div className="lp-wrap">
            <p className="lp-eyebrow">{contact.eyebrow}</p>
            <h1 id="ct-title" className="lp-h1">
              {contact.h1Lead} <em>{contact.h1Accent}</em>
            </h1>
            <p className="lp-lead">{contact.lead}</p>
            <div className="ct-grid">
              <Suspense fallback={<div className="ct-card ct-form" />}>
                <ContactForm />
              </Suspense>
              <aside className="ct-aside">
                <div>
                  <p className="ct-aside__title">{a.emailTitle}</p>
                  <a className="ct-aside__email" href={ROUTES.email}>
                    <Mail size={16} aria-hidden="true" />
                    {a.email}
                  </a>
                  <p className="ct-aside__body">{a.emailBody}</p>
                </div>
                <div>
                  <p className="ct-aside__title">{a.helpTitle}</p>
                  <p className="ct-aside__body">{a.helpBody}</p>
                </div>
                <div>
                  <p className="ct-aside__title">{a.pricingTitle}</p>
                  <p className="ct-aside__body">
                    {a.pricingBody}{" "}
                    <Link href={ROUTES.pricing}>{a.pricingLink}</Link>
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
