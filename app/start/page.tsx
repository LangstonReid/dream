import Link from "next/link";

import { btnPrimary } from "@/components/landing/ui";
import { FOOTER, ROUTES, START } from "@/lib/copy/landing";

/**
 * The pilot request page. The form is not built yet; the page sends people to
 * the team's address so the "Start a pilot" links on the landing page lead
 * somewhere.
 */
export default function StartPilot(): React.ReactElement {
  return (
    <div className="lp min-h-screen">
      <main className="mx-auto max-w-[620px] px-6 py-24 text-center">
        <h1 className="font-heading text-lp-heading-m text-lp-navy md:text-lp-heading">
          {START.heading}
        </h1>
        <p className="mt-4 text-lp-body text-lp-ink-body">{START.body}</p>
        <a
          href={`mailto:${FOOTER.email}?subject=${START.mailSubject}`}
          className={`${btnPrimary} mt-8`}
        >
          {START.cta}
        </a>
        <p className="mt-8 text-lp-body-sm text-lp-ink-muted">
          <Link href={ROUTES.signIn} className="underline underline-offset-4">
            {START.signIn}
          </Link>
        </p>
      </main>
    </div>
  );
}
