"use client";

/**
 * Words.
 *
 * The sentences attendees actually read. Defaults are written to work for any
 * event, so an empty field is never a blank screen: it shows the shipped copy
 * as placeholder, and the preview renders that same copy.
 */

import { COMPLETION_DREAM_LINE, TRUST_LINE } from "@/lib/onboarding/strings";
import {
  COPY_DEFAULTS,
  ROLE_PRESETS,
  type RolePreset,
  resolveRoles,
  timeEstimate,
} from "@/lib/organizer/setup-defaults";
import {
  Field,
  Group,
  inputClass,
  Locked,
  SoonRow,
  TextField,
  Toggle,
  TokenRow,
} from "../controls";
import type { SectionProps } from "./types";

export function WordsSection({
  draft,
  patch,
  onFocusField,
}: SectionProps): React.ReactElement {
  const words = draft.words;
  const roles = resolveRoles(words);
  const minutes = timeEstimate(draft.questions);

  const setWelcome = (next: Partial<typeof words.welcome>) =>
    patch({ words: { ...words, welcome: { ...words.welcome, ...next } } });
  const setCompletion = (next: Partial<typeof words.completion>) =>
    patch({
      words: { ...words, completion: { ...words.completion, ...next } },
    });

  const appendToken = (
    current: string | null,
    token: string,
    apply: (value: string) => void,
  ) => apply(`${current ?? ""}${token}`);

  return (
    <>
      <Group label="Welcome">
        <Field
          label="Headline"
          helper="Three parts, so the emphasis word can carry the style."
          onReset={
            words.welcome.headline.before ||
            words.welcome.headline.emphasis ||
            words.welcome.headline.after
              ? () =>
                  setWelcome({
                    headline: {
                      before: null,
                      emphasis: null,
                      after: null,
                      italic: words.welcome.headline.italic,
                    },
                  })
              : null
          }
          defaultLabel="You're invited."
        >
          <div className="grid grid-cols-[1fr_1fr_4rem] items-end gap-2">
            {(
              [
                ["before", COPY_DEFAULTS.welcome.before, "Lead-in"],
                ["emphasis", COPY_DEFAULTS.welcome.emphasis, "Emphasis word"],
                ["after", COPY_DEFAULTS.welcome.after, "End"],
              ] as const
            ).map(([key, fallback, partLabel]) => (
              <label key={key} className="block min-w-0">
                <span className="mb-1 block text-[11px] text-text-faint">
                  {partLabel}
                </span>
                <input
                  aria-label={`Headline ${partLabel.toLowerCase()}`}
                  value={words.welcome.headline[key] ?? ""}
                  placeholder={fallback}
                  onFocus={() => onFocusField("welcome", "headline")}
                  onChange={(e) =>
                    setWelcome({
                      headline: {
                        ...words.welcome.headline,
                        [key]: e.target.value || null,
                      },
                    })
                  }
                  className={inputClass}
                />
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] leading-snug text-text-faint">
            Reads as{" "}
            <span className="text-foreground">
              {words.welcome.headline.before ?? COPY_DEFAULTS.welcome.before}{" "}
              <span
                className={
                  words.welcome.headline.italic
                    ? "italic text-primary"
                    : "text-primary"
                }
              >
                {words.welcome.headline.emphasis ??
                  COPY_DEFAULTS.welcome.emphasis}
              </span>
              {words.welcome.headline.after ?? COPY_DEFAULTS.welcome.after}
            </span>
          </p>
          <div className="mt-2">
            <Toggle
              label="Italicize the emphasis word"
              checked={words.welcome.headline.italic}
              onChange={(italic) =>
                setWelcome({ headline: { ...words.welcome.headline, italic } })
              }
            />
          </div>
        </Field>

        <TextField
          label="Opening line"
          value={words.welcome.ledeOne}
          onChange={(value) => setWelcome({ ledeOne: value })}
          placeholder={COPY_DEFAULTS.welcome.ledeOne}
          onFocus={() => onFocusField("welcome", "lede")}
          max={140}
          multiline
          rows={2}
          helper="Follows the event name on the welcome page. The name is inserted for you."
        />
        <TextField
          label="Second line"
          value={words.welcome.ledeTwo}
          onChange={(value) => setWelcome({ ledeTwo: value })}
          placeholder={COPY_DEFAULTS.welcome.ledeTwo}
          onFocus={() => onFocusField("welcome", "lede")}
          max={120}
          multiline
          rows={2}
          helper="The bolder line beneath, and the last thing read before the button."
        />
        <TextField
          label="Button label"
          value={words.welcome.cta}
          onChange={(value) => setWelcome({ cta: value })}
          placeholder={COPY_DEFAULTS.welcome.cta}
          onFocus={() => onFocusField("welcome", "cta")}
          max={16}
        />

        <Field label="Time estimate">
          <div className="flex items-center justify-between rounded-sm border border-border bg-surface-2 px-3 py-2">
            <span className="text-[13px] text-text-faint">
              About {minutes} {minutes === 1 ? "minute" : "minutes"}
            </span>
            <span className="text-[11px] text-text-faint">Computed</span>
          </div>
          <p className="mt-1 text-[12px] leading-snug text-text-faint">
            Recalculated from what you ask in Questions, so the promise stays
            true.
          </p>
        </Field>

        <Locked
          label="Trust line"
          value={TRUST_LINE}
          reason="Attendees rely on this promise. It reads the same at every event."
        />

        <div>
          <TextField
            label="Footer left"
            value={words.welcome.footerLeft}
            onChange={(value) => setWelcome({ footerLeft: value })}
            placeholder={COPY_DEFAULTS.welcome.footerLeft}
            onFocus={() => onFocusField("welcome", "footer")}
            max={60}
          />
          <TokenRow
            tokens={["Event", "Host", "noun"]}
            onInsert={(token) =>
              appendToken(words.welcome.footerLeft, token, (value) =>
                setWelcome({ footerLeft: value }),
              )
            }
          />
        </div>
      </Group>

      <Group label="Roles">
        <Field
          label="Role vocabulary"
          helper="Used during onboarding. After joining, attendees see Dream's standard terms."
        >
          <div className="space-y-1.5">
            {(
              [
                ["dream", ROLE_PRESETS.dream.label],
                ["offering", ROLE_PRESETS.offering.label],
                ["connector", ROLE_PRESETS.connector.label],
                ["custom", "Custom"],
              ] as Array<[RolePreset, string]>
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() =>
                  patch({
                    words: { ...words, roles: { ...words.roles, preset } },
                  })
                }
                aria-pressed={words.roles.preset === preset}
                className={[
                  "block w-full rounded-sm border px-3 py-2 text-left text-[13px] transition-colors",
                  words.roles.preset === preset
                    ? "border-primary bg-primary-tint font-semibold text-primary"
                    : "border-border text-foreground hover:border-primary/50",
                ].join(" ")}
              >
                {label}
              </button>
            ))}
          </div>

          {words.roles.preset === "custom" && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                aria-label="Maker word"
                value={words.roles.maker ?? ""}
                placeholder={ROLE_PRESETS.dream.maker}
                onChange={(e) =>
                  patch({
                    words: {
                      ...words,
                      roles: { ...words.roles, maker: e.target.value || null },
                    },
                  })
                }
                className={inputClass}
              />
              <input
                aria-label="Catcher word"
                value={words.roles.catcher ?? ""}
                placeholder={ROLE_PRESETS.dream.catcher}
                onChange={(e) =>
                  patch({
                    words: {
                      ...words,
                      roles: {
                        ...words.roles,
                        catcher: e.target.value || null,
                      },
                    },
                  })
                }
                className={inputClass}
              />
            </div>
          )}

          <p className="mt-2 rounded-sm border-l-2 border-primary bg-primary-tint px-2.5 py-1.5 text-[12px] leading-snug text-heading">
            Your dreams are searching for a {roles.makerLower}.
          </p>
        </Field>
      </Group>

      <Group label="Completion">
        <div>
          <TextField
            label="Headline"
            value={words.completion.headline}
            onChange={(value) => setCompletion({ headline: value })}
            placeholder={COPY_DEFAULTS.completion.headline}
            onFocus={() => onFocusField("done", "completion")}
            max={40}
          />
          <TokenRow
            tokens={["first name"]}
            onInsert={(token) =>
              appendToken(words.completion.headline, token, (value) =>
                setCompletion({ headline: value }),
              )
            }
          />
        </div>

        <div>
          <TextField
            label="Body"
            value={words.completion.body}
            onChange={(value) => setCompletion({ body: value })}
            placeholder={COPY_DEFAULTS.completion.body}
            onFocus={() => onFocusField("done", "completion")}
            max={200}
            multiline
            rows={3}
          />
          <TokenRow
            tokens={["maker", "catcher", "first name"]}
            onInsert={(token) =>
              appendToken(words.completion.body, token, (value) =>
                setCompletion({ body: value }),
              )
            }
          />
        </div>

        <TextField
          label="Button label"
          value={words.completion.cta}
          onChange={(value) => setCompletion({ cta: value })}
          placeholder={COPY_DEFAULTS.completion.cta}
          onFocus={() => onFocusField("done", "completion")}
          max={28}
        />

        {/*
          The button's destination was retired with attendee accounts: it
          always opens the Dream handoff (first time) or Home. The stored
          value is kept, and ignored, so older setups still load.
        */}
        <Locked
          label="Under your completion copy"
          value={COMPLETION_DREAM_LINE}
          reason="The first time an attendee sees Dream's name, one screen before they step into their account. It can't be edited or removed."
        />
        <Locked
          label="Where the button goes"
          value="The Dream handoff, then the attendee's Home"
          reason="After joining, attendees keep one account across every event on Dream. It carries Dream's name so they always know where their dreams live."
        />
        <Locked
          label="Emails after joining"
          value="Sign-in, match, and message emails, from Dream"
          reason="These come from Dream and link into the attendee's account. Your event is named in every one."
        />
      </Group>

      <Group label="Advanced copy">
        <SoonRow
          label="Reword the step titles and buttons"
          helper="Every heading and button inside the five steps."
        />
      </Group>
    </>
  );
}
