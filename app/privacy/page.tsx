import type { Metadata } from "next";

import { FOOTER, PRIVACY } from "@/lib/copy/landing";

export const metadata: Metadata = {
  title: `${PRIVACY.title} · Dream`,
};

/**
 * Placeholder. The footer links here, so the route exists; the policy itself
 * is the client's to supply.
 */
export default function Privacy(): React.ReactElement {
  return (
    <div className="lp min-h-screen">
      <main className="mx-auto max-w-[620px] px-6 py-24">
        <h1 className="font-heading text-lp-heading-m text-lp-navy md:text-lp-heading">
          {PRIVACY.title}
        </h1>
        <p className="mt-4 text-lp-body text-lp-ink-body">
          {PRIVACY.before}{" "}
          <a
            href={`mailto:${FOOTER.email}`}
            className="underline underline-offset-4"
          >
            {FOOTER.email}
          </a>{" "}
          {PRIVACY.after}
        </p>
      </main>
    </div>
  );
}
