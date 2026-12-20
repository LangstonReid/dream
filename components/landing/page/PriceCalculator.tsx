"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { PRICING_PAGE } from "@/lib/copy/pricing-page";
import {
  bandFloor,
  bandFor,
  bandLabel,
  contactForPlan,
  type PlanId,
  staffTimeSaved,
  usd,
  usdEach,
} from "@/lib/pricing/plans";

const copy = PRICING_PAGE.calculator;
const MAX = 6000;

/** Pick a plan and a size, read the price. */
export function PriceCalculator(): React.ReactElement {
  const [plan, setPlan] = useState<PlanId>("event");
  const [people, setPeople] = useState(150);
  const sliderId = useId();
  const band = bandFor(plan, people);
  const each = band ? band.price / Math.max(people, 1) : 0;

  return (
    <section className="pp-calc" aria-labelledby="pp-calc-title">
      <h2 id="pp-calc-title" className="pp-calc__title">
        {copy.title}
      </h2>
      <div className="pp-calc__grid">
        <div>
          <fieldset className="pp-seg">
            <legend className="sr-only">{copy.planLabel}</legend>
            {(["event", "community"] as const).map((id) => (
              <label key={id} data-checked={plan === id}>
                <input
                  type="radio"
                  name="pp-plan"
                  value={id}
                  checked={plan === id}
                  onChange={() => setPlan(id)}
                />
                <span>{copy.plans[id]}</span>
              </label>
            ))}
          </fieldset>
          <label htmlFor={sliderId} className="pp-calc__label">
            {copy.sizeLabel}
          </label>
          <div className="pp-calc__size">
            <input
              id={sliderId}
              type="range"
              min={10}
              max={MAX}
              step={10}
              value={Math.min(people, MAX)}
              onChange={(e) => setPeople(Number(e.target.value))}
            />
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={100000}
              aria-label={copy.sizeLabel}
              value={people}
              onChange={(e) =>
                setPeople(Math.max(1, Math.round(Number(e.target.value) || 1)))
              }
            />
          </div>
        </div>
        <output className="pp-calc__out" aria-live="polite">
          {band ? (
            <>
              <span className="pp-calc__price">{usd(band.price)}</span>
              <span className="pp-calc__cadence">
                {plan === "event" ? copy.perEvent : copy.perMonth}
              </span>
              <span className="pp-calc__each">
                {plan === "event"
                  ? copy.perPerson(usdEach(each))
                  : copy.perMember(usdEach(each))}
              </span>
              <span className="pp-calc__band">
                {copy.band(bandFloor(plan, band), band.upTo)}
              </span>
              <span className="pp-calc__saves">
                {copy.saves(usd(staffTimeSaved(plan, band.upTo)))}
              </span>
              <Link
                href={contactForPlan(plan, band)}
                className="lp-btn lp-btn--primary pp-calc__cta"
              >
                {copy.cta}
              </Link>
            </>
          ) : (
            <>
              <span className="pp-calc__custom">{copy.custom}</span>
              <span className="pp-calc__band">
                {bandLabel(plan, null)} {copy.peopleWord}
              </span>
              <Link
                href={contactForPlan(plan, null)}
                className="lp-btn lp-btn--primary pp-calc__cta"
              >
                {copy.customCta}
              </Link>
            </>
          )}
        </output>
      </div>
    </section>
  );
}
