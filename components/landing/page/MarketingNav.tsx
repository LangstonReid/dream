"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { type MouseEventHandler, useId, useRef, useState } from "react";

import { MARKETING_NAV, ROUTES } from "@/lib/copy/landing-page";
import { DemoEntryButton } from "./DemoEntryButton";
import { Wordmark } from "./Wordmark";

export function MarketingNav({
  productHref = "/#how",
  onProductClick,
  onNavigate,
  testId = "marketing-nav",
  productActive = false,
  pricingActive = false,
}: {
  productHref?: string;
  onProductClick?: MouseEventHandler<HTMLAnchorElement>;
  onNavigate?: (label: string) => void;
  testId?: string;
  productActive?: boolean;
  /** True on the pricing page itself. */
  pricingActive?: boolean;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const n = MARKETING_NAV;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: delegated click tracking and Escape to close the menu, not a control.
    <header
      className="lp-mnav"
      data-testid={testId}
      onClickCapture={(event) => {
        const link = (event.target as Element).closest("a,button");
        const label = link?.textContent?.trim();
        if (label) onNavigate?.(label);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <div className="lp-wrap lp-nav__bar">
        <div className="lp-nav__left">
          <Wordmark />
          <nav className="lp-nav__links" aria-label={n.main}>
            <a
              href={productHref}
              onClick={onProductClick}
              className="lp-nav__link"
              aria-current={productActive ? "location" : undefined}
              data-testid="link-product"
            >
              {n.product}
            </a>
            <a
              href={ROUTES.pricing}
              aria-current={pricingActive ? "page" : undefined}
              className="lp-nav__link"
              data-testid="link-pricing"
            >
              {n.pricing}
            </a>
          </nav>
        </div>
        <DemoEntryButton />
        <div className="lp-nav__right">
          <Link
            href={ROUTES.signIn}
            className="lp-nav__link lp-nav__wide"
            data-testid="link-signin"
          >
            {n.signIn}
          </Link>
          <Link
            href={ROUTES.getStarted}
            className="lp-btn lp-btn--outline lp-btn--sm lp-nav__wide"
            data-testid="button-host-event"
          >
            {n.hostEvent}
          </Link>
          <Link
            href={ROUTES.invite}
            className="lp-btn lp-btn--ink lp-btn--sm lp-nav__mid"
            data-testid="button-join-link"
          >
            {n.joinLink}
          </Link>
          <button
            ref={button}
            type="button"
            className="lp-nav__menu"
            aria-label={open ? n.menuClose : n.menuOpen}
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((value) => !value)}
            data-testid="button-menu"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
      {open && (
        <div
          id={menuId}
          className="lp-nav__sheet"
          data-testid="marketing-nav-menu"
        >
          <div className="lp-wrap lp-nav__sheet-inner">
            <a
              href={productHref}
              onClick={(event) => {
                onProductClick?.(event);
                setOpen(false);
              }}
              className="lp-nav__row"
              aria-current={productActive ? "location" : undefined}
            >
              {n.product}
            </a>
            {/* biome-ignore lint/a11y/useValidAnchor: a real link that also closes the menu. */}
            <a
              href={ROUTES.pricing}
              aria-current={pricingActive ? "page" : undefined}
              onClick={() => setOpen(false)}
              className="lp-nav__row"
            >
              {n.pricing}
            </a>
            <Link
              href={ROUTES.signIn}
              onClick={() => setOpen(false)}
              className="lp-nav__row"
            >
              {n.signIn}
            </Link>
            <div className="lp-nav__sheet-ctas">
              <Link href={ROUTES.getStarted} className="lp-btn lp-btn--outline">
                {n.hostEvent}
              </Link>
              <Link
                href={ROUTES.invite}
                onClick={() => setOpen(false)}
                className="lp-btn lp-btn--ink"
              >
                {n.joinLink}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
