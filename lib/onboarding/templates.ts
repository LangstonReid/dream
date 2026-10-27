/**
 * Versioned template config for Dreams and Gives (v3).
 *
 * Every Dream is WHAT + WHO + DONE + WHEN. Every Give is WHAT + WHO + PROOF +
 * HOW MUCH. Attendees never see that structure: they edit a finished sentence.
 *
 * v3 changes, in short. Each template ships an `example` plus the
 * `exampleSlots` behind it, so the sentence loads fully filled in ghost text
 * and nobody stares at holes. `secondPerson` is authored, not derived, for
 * the confirm screen. `typedOnly` names the slots that must be written by
 * hand, which is what stops three attendees submitting the same sentence.
 * `jargonChips` hold vocabulary only an accelerator would use, unlocked per
 * event preset.
 *
 * Copy rules: plain verbs, no metaphors, no em dashes. Hints are examples
 * ("e.g. pitch deck"), never labels. Proof chips name a number or an artifact.
 * Capacity is always a number. Four slots per sentence maximum.
 */

import {
  BY_WHEN_OPTIONS,
  type CategoryDef,
  type CategoryKey,
  type TemplateConfig,
  type TemplateDef,
} from "./types";

export const TEMPLATE_VERSION = 3;

const CATEGORIES: CategoryDef[] = [
  // ── 1. Raise money / Give money ─────────────────────────────
  {
    key: "investors",
    order: 1,
    defaultRow: true,
    dreamChip: "Raise money",
    giveChip: "Give money",
    meaning: "Money for something you are building.",
    subTemplates: [
      {
        key: "deploying",
        label: "I invest and want to meet founders",
        dream: {
          id: "dream.investors.deploying",
          sentence:
            "I invest in {backs} and want to meet {number} founders raising around {amount}.",
          secondPerson:
            "You invest in {backs} and want to meet {number} founders raising around {amount}.",
          slots: {
            backs: {
              hint: "e.g. consumer apps",
              chips: [
                "consumer apps",
                "AI", // copy-ok: a topic attendees choose, not product copy
                "health",
                "climate",
                "creators",
                "first-time founders",
              ],
              required: true,
            },
            number: {
              hint: "e.g. up to 5",
              chips: ["up to 3", "up to 5", "up to 10"],
              required: true,
            },
            amount: {
              hint: "e.g. $100k",
              chips: ["$25k", "$100k", "$500k", "$1M+"],
              required: true,
            },
          },
          doneWhen: {
            default: "one founder meeting",
            options: ["one founder meeting", "one company I look at seriously"],
          },
          typedOnly: [],
          example:
            "I invest in consumer apps and want to meet up to 5 founders raising around $100k.",
          exampleSlots: {
            backs: "consumer apps",
            number: "up to 5",
            amount: "$100k",
          },
        },
      },
    ],
    dream: {
      id: "dream.investors",
      sentence:
        "I'm raising {amount} for {thing} and want to meet {who} who fund things like {backs}.",
      secondPerson:
        "You're raising {amount} for {thing} and want to meet {who} who fund things like {backs}.",
      slots: {
        amount: {
          hint: "e.g. $100k",
          chips: ["$25k", "$100k", "$500k", "$1M+", "a grant", "sponsorship"],
          required: true,
        },
        thing: {
          hint: "e.g. an app that helps new parents sleep-train",
          chips: [],
          required: true,
        },
        who: {
          hint: "e.g. angels",
          chips: ["angels", "seed funds", "grant programs", "sponsors"],
          required: true,
          jargonChips: ["family offices"],
        },
        backs: {
          hint: "e.g. consumer health",
          chips: [
            "consumer apps",
            "AI", // copy-ok: a topic attendees choose, not product copy
            "health",
            "climate",
            "creators",
            "first-time founders",
          ],
          required: true,
        },
      },
      doneWhen: {
        default: "one investor meeting",
        options: [
          "one intro to an investor",
          "one investor meeting",
          "one check committed",
        ],
      },
      typedOnly: ["thing"],
      example:
        "I'm raising $100k for an app that helps new parents sleep-train and want to meet angels who fund things like consumer health.",
      exampleSlots: {
        amount: "$100k",
        thing: "an app that helps new parents sleep-train",
        who: "angels",
        backs: "consumer health",
      },
    },
    give: {
      id: "give.investors",
      sentence:
        "I can {what} for {who}. I've {proof}. I can do this for up to {n} people.",
      secondPerson:
        "You can {what} for {who}. You've {proof}. You can do this for up to {n} people.",
      slots: {
        what: {
          hint: "e.g. write a check",
          chips: [
            "write a check",
            "intro you to investors",
            "intro you to grant programs",
            "sponsor you",
          ],
          required: true,
        },
        who: {
          hint: "e.g. very early founders",
          chips: [
            "very early founders",
            "student founders",
            "nonprofits",
            "creators",
          ],
          required: true,
          jargonChips: ["pre-seed founders"],
        },
        proof: {
          hint: "e.g. backed 4 startups",
          chips: [
            "backed 4 startups",
            "worked at a VC",
            "know 10+ angels personally",
            "run a sponsorship budget",
          ],
          required: true,
        },
        n: {
          hint: "e.g. 3",
          chips: ["1", "3", "5"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I can intro you to investors for very early founders. I've backed 4 startups. I can do this for up to 3 people.",
      exampleSlots: {
        what: "intro you to investors",
        who: "very early founders",
        proof: "backed 4 startups",
        n: "3",
      },
    },
  },

  // ── 2. Find customers / Be a customer ───────────────────────
  {
    key: "customers",
    order: 2,
    defaultRow: true,
    dreamChip: "Find customers",
    giveChip: "Be a customer",
    meaning: "People who buy, pilot, or try what you make.",
    subTemplates: null,
    dream: {
      id: "dream.customers",
      sentence: "I want {number} {customer_type} to {action} my {product}.",
      secondPerson:
        "You want {number} {customer_type} to {action} your {product}.",
      slots: {
        number: {
          hint: "e.g. 5",
          chips: ["1", "5", "10", "50"],
          required: true,
        },
        customer_type: {
          hint: "e.g. schools",
          chips: [
            "small businesses",
            "schools",
            "founders",
            "parents",
            "restaurants",
          ],
          required: true,
          jargonChips: ["HR buyers"],
        },
        action: {
          hint: "e.g. buy",
          chips: [
            "buy",
            "try it for a month, paid",
            "try it free and tell me what they think",
          ],
          required: true,
          jargonChips: ["run a paid pilot"],
        },
        product: {
          hint: "e.g. software that tracks state rules for schools",
          chips: [],
          required: true,
        },
      },
      doneWhen: {
        default: "one paying customer",
        options: ["one signed up", "one paying customer", "one trial running"],
      },
      typedOnly: ["product"],
      example:
        "I want 5 schools to try it for a month, paid my software that tracks state rules for schools.",
      exampleSlots: {
        number: "5",
        customer_type: "schools",
        action: "try it for a month, paid",
        product: "software that tracks state rules for schools",
      },
    },
    give: {
      id: "give.customers",
      sentence:
        "I can {action} because I'm {role} at {org}. Good fit if you sell to {who}.",
      secondPerson:
        "You can {action} because you're {role} at {org}. Good fit if they sell to {who}.",
      slots: {
        action: {
          hint: "e.g. run a trial",
          chips: [
            "buy it",
            "run a trial",
            "be an early tester",
            "get it in front of my team",
          ],
          required: true,
        },
        role: {
          hint: "e.g. a buyer",
          chips: ["the owner", "a buyer", "a team lead", "on the team"],
          required: true,
        },
        org: {
          hint: "e.g. a 200-person school district",
          chips: [],
          required: true,
        },
        who: {
          hint: "e.g. schools",
          chips: [
            "schools",
            "small businesses",
            "big companies",
            "consumers",
            "nonprofits",
          ],
          required: true,
        },
      },
      typedOnly: ["org"],
      example:
        "I can run a trial because I'm a buyer at a 200-person school district. Good fit if you sell to schools.",
      exampleSlots: {
        action: "run a trial",
        role: "a buyer",
        org: "a 200-person school district",
        who: "schools",
      },
    },
  },

  // ── 3. Find a cofounder / Be a cofounder ────────────────────
  {
    key: "cofounder",
    order: 3,
    defaultRow: true,
    dreamChip: "Find a cofounder",
    giveChip: "Be a cofounder",
    meaning: "Someone to build it with you.",
    subTemplates: null,
    dream: {
      id: "dream.cofounder",
      sentence:
        "I'm building {thing}. I need a cofounder who can {skill} and can go {commitment}.",
      secondPerson:
        "You're building {thing}. You need a cofounder who can {skill} and can go {commitment}.",
      slots: {
        thing: {
          hint: "e.g. a bracelet that records your day",
          chips: [],
          required: true,
        },
        skill: {
          hint: "e.g. code",
          chips: [
            "code",
            "design",
            "sell",
            "run operations",
            "raise money",
            "run the science",
          ],
          required: true,
        },
        commitment: {
          hint: "e.g. full-time",
          chips: [
            "full-time",
            "nights and weekends",
            "part-time until we raise",
          ],
          required: true,
        },
      },
      doneWhen: {
        default: "one person says yes and we start working",
        options: ["one person says yes and we start working"],
      },
      typedOnly: ["thing"],
      example:
        "I'm building a bracelet that records your day. I need a cofounder who can code and can go full-time.",
      exampleSlots: {
        thing: "a bracelet that records your day",
        skill: "code",
        commitment: "full-time",
      },
    },
    give: {
      id: "give.cofounder",
      sentence:
        "I'm open to cofounding {company_type} as the {role} person. I've built {proof}. I can go {how_much}.",
      secondPerson:
        "You're open to cofounding {company_type} as the {role} person. You've built {proof}. You can go {how_much}.",
      slots: {
        company_type: {
          hint: "e.g. a hardware company",
          chips: [
            "a consumer app",
            "a hardware company",
            "a B2B tool",
            "a studio",
            "a nonprofit",
          ],
          required: true,
        },
        role: {
          hint: "e.g. technical",
          chips: ["technical", "design", "business", "operations", "science"],
          required: true,
        },
        proof: {
          hint: "e.g. two products end to end",
          chips: [
            "two products end to end",
            "a team of 12",
            "a brand from zero",
            "the backend at my last job",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. full-time now",
          chips: [
            "full-time now",
            "nights and weekends",
            "after I finish my current project",
          ],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I'm open to cofounding a hardware company as the technical person. I've built two products end to end. I can go full-time now.",
      exampleSlots: {
        company_type: "a hardware company",
        role: "technical",
        proof: "two products end to end",
        how_much: "full-time now",
      },
    },
  },

  // ── 4. Work / Hire or refer ─────────────────────────────────
  {
    key: "hiring",
    order: 4,
    defaultRow: true,
    dreamChip: "Work",
    giveChip: "Hire or refer",
    meaning: "You are bringing someone onto your team.",
    subTemplates: null,
    dream: {
      id: "dream.hiring",
      sentence: "I'm hiring {role} who can {skill}. It's {type} and {pay}.",
      secondPerson:
        "You're hiring {role} who can {skill}. It's {type} and {pay}.",
      slots: {
        role: {
          hint: "e.g. a designer",
          chips: [
            "an engineer",
            "a designer",
            "a salesperson",
            "a marketer",
            "an ops lead",
            "an intern",
          ],
          required: true,
        },
        skill: {
          hint: "e.g. build a brand from scratch",
          chips: [],
          required: true,
        },
        type: {
          hint: "e.g. contract",
          chips: ["full-time", "part-time", "contract", "an internship"],
          required: true,
        },
        pay: {
          hint: "e.g. paid",
          chips: ["paid", "equity", "paid + equity", "unpaid, for credit"],
          required: true,
        },
      },
      doneWhen: {
        default: "3 qualified people referred to me",
        options: ["one person hired", "3 qualified people referred to me"],
      },
      typedOnly: ["skill"],
      example:
        "I'm hiring a designer who can build a brand from scratch. It's contract and paid.",
      exampleSlots: {
        role: "a designer",
        skill: "build a brand from scratch",
        type: "contract",
        pay: "paid",
      },
    },
    give: {
      id: "give.hiring",
      sentence:
        "I can refer you to a great {role} for {team_type}. I know {proof}.",
      secondPerson:
        "You can refer a great {role} for {team_type}. You know {proof}.",
      slots: {
        role: {
          hint: "e.g. designer",
          chips: [
            "engineer",
            "designer",
            "salesperson",
            "marketer",
            "ops lead",
          ],
          required: true,
        },
        team_type: {
          hint: "e.g. early startups",
          chips: [
            "early startups",
            "growing teams",
            "nonprofits",
            "studios",
            "any team hiring",
          ],
          required: true,
        },
        proof: {
          hint: "e.g. a designer I'd vouch for",
          chips: [
            "5+ strong engineers",
            "a designer I'd vouch for",
            "the best salesperson I've worked with",
          ],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I can refer you to a great designer for early startups. I know a designer I'd vouch for.",
      exampleSlots: {
        role: "designer",
        team_type: "early startups",
        proof: "a designer I'd vouch for",
      },
    },
  },

  // ── 5. Work / Hire or refer ─────────────────────────────────
  {
    key: "job",
    order: 5,
    defaultRow: true,
    dreamChip: "Work",
    giveChip: "Hire or refer",
    meaning: "You want to work somewhere.",
    subTemplates: null,
    dream: {
      id: "dream.job",
      sentence:
        "I want {role} at {company_type} doing {work}. My strongest skill is {skill}.",
      secondPerson:
        "You want {role} at {company_type} doing {work}. Your strongest skill is {skill}.",
      slots: {
        role: {
          hint: "e.g. an internship",
          chips: [
            "a job",
            "an internship",
            "a fellowship",
            "a contract gig",
            "a board seat",
          ],
          required: true,
        },
        company_type: {
          hint: "e.g. an early startup",
          chips: [
            "an early startup",
            "a big tech company",
            "an agency",
            "a nonprofit",
            "a studio",
            "a fund",
          ],
          required: true,
        },
        work: {
          hint: "e.g. product design",
          chips: [
            "product design",
            "engineering",
            "sales",
            "marketing",
            "research",
            "operations",
          ],
          required: true,
        },
        skill: {
          hint: "e.g. turning fuzzy ideas into clean screens",
          chips: [],
          required: true,
        },
      },
      doneWhen: {
        default: "two real interviews",
        options: ["two real interviews", "one offer"],
      },
      typedOnly: ["skill"],
      example:
        "I want an internship at an early startup doing product design. My strongest skill is turning fuzzy ideas into clean screens.",
      exampleSlots: {
        role: "an internship",
        company_type: "an early startup",
        work: "product design",
        skill: "turning fuzzy ideas into clean screens",
      },
    },
    give: {
      id: "give.job",
      sentence: "I can hire for {role} at {org}. What I look for: {proof}.",
      secondPerson:
        "You can hire for {role} at {org}. What you look for: {proof}.",
      slots: {
        role: {
          hint: "e.g. design",
          chips: ["engineering", "design", "sales", "marketing", "operations"],
          required: true,
        },
        org: {
          hint: "e.g. a 40-person fintech",
          chips: [],
          required: true,
        },
        proof: {
          hint: "e.g. work you shipped, not grades",
          chips: [
            "work you shipped, not grades",
            "clear writing",
            "someone who finishes things",
          ],
          required: true,
        },
      },
      typedOnly: ["org"],
      example:
        "I can hire for design at a 40-person fintech. What I look for: work you shipped, not grades.",
      exampleSlots: {
        role: "design",
        org: "a 40-person fintech",
        proof: "work you shipped, not grades",
      },
    },
  },

  // ── 6. Get guidance / Share what I know ─────────────────────
  {
    key: "mentor",
    order: 6,
    defaultRow: true,
    dreamChip: "Get guidance",
    giveChip: "Share what I know",
    meaning: "Someone in your corner, meeting with you over time.",
    subTemplates: null,
    dream: {
      id: "dream.mentor",
      sentence:
        "I want someone in my corner who has {done_what} to help me {goal} over the next {months}.",
      secondPerson:
        "You want someone in your corner who has {done_what} to help you {goal} over the next {months}.",
      slots: {
        done_what: {
          hint: "e.g. built a brand from zero",
          chips: [
            "raised a seed round",
            "sold a company",
            "led a design team",
            "built a brand from zero",
            "broke into my industry",
          ],
          required: true,
        },
        goal: {
          hint: "e.g. close my first 3 customers",
          chips: [],
          required: true,
        },
        months: {
          hint: "e.g. 6 months",
          chips: ["3 months", "6 months", "12 months"],
          required: true,
        },
      },
      doneWhen: {
        default: "one person meeting with me monthly",
        options: [
          "one person meeting with me monthly",
          "one person meeting with me every two weeks",
        ],
      },
      typedOnly: ["goal"],
      example:
        "I want someone in my corner who has built a brand from zero to help me close my first 3 customers over the next 6 months.",
      exampleSlots: {
        done_what: "built a brand from zero",
        goal: "close my first 3 customers",
        months: "6 months",
      },
    },
    give: {
      id: "give.mentor",
      sentence:
        "I'll mentor up to {how_much} people working on {what}. I've {proof}. We'd talk {cadence}.",
      secondPerson:
        "You'll mentor up to {how_much} people working on {what}. You've {proof}. You'd talk {cadence}.",
      slots: {
        how_much: {
          hint: "e.g. 2",
          chips: ["1", "2", "3"],
          required: true,
        },
        what: {
          hint: "e.g. first raises",
          chips: [
            "first products",
            "first raises",
            "design careers",
            "getting into tech",
            "nonprofits",
          ],
          required: true,
        },
        proof: {
          hint: "e.g. raised a seed round",
          chips: [
            "raised a seed round",
            "sold a company",
            "led a design team",
            "built a brand from zero",
          ],
          required: true,
        },
        cadence: {
          hint: "e.g. monthly",
          chips: ["monthly", "every two weeks", "by text whenever"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I'll mentor up to 2 people working on first raises. I've raised a seed round. We'd talk monthly.",
      exampleSlots: {
        how_much: "2",
        what: "first raises",
        proof: "raised a seed round",
        cadence: "monthly",
      },
    },
  },

  // ── 7. Get guidance / Share what I know ─────────────────────
  {
    key: "feedback",
    order: 7,
    defaultRow: true,
    dreamChip: "Get guidance",
    giveChip: "Share what I know",
    meaning: "An honest reaction to something you have made.",
    subTemplates: null,
    dream: {
      id: "dream.feedback",
      sentence:
        "Honest feedback on my {thing} from someone who has {done_what}. What I'm unsure about: {worry}.",
      secondPerson:
        "You want honest feedback on your {thing} from someone who has {done_what}. What you're unsure about: {worry}.",
      slots: {
        thing: {
          hint: "e.g. pitch deck",
          chips: [
            "pitch deck",
            "product",
            "portfolio",
            "landing page",
            "business plan",
            "writing",
            "film cut",
          ],
          required: true,
        },
        done_what: {
          hint: "e.g. raised money",
          chips: [
            "raised money",
            "shipped a product",
            "hired designers",
            "sold to customers like mine",
            "published",
          ],
          required: true,
        },
        worry: {
          hint: "one line, e.g. is the pricing clear",
          chips: [],
          required: true,
        },
      },
      doneWhen: {
        default: "a review I can act on, within 2 weeks",
        options: [
          "a review I can act on, within 2 weeks",
          "a review I can act on, within a month",
        ],
      },
      typedOnly: ["worry"],
      example:
        "Honest feedback on my pitch deck from someone who has raised money. What I'm unsure about: is the pricing clear.",
      exampleSlots: {
        thing: "pitch deck",
        done_what: "raised money",
        worry: "is the pricing clear",
      },
    },
    give: {
      id: "give.feedback",
      sentence:
        "I'll give honest feedback on {thing_type}. I've {proof}. I can review up to {how_much}.",
      secondPerson:
        "You'll give honest feedback on {thing_type}. You've {proof}. You can review up to {how_much}.",
      slots: {
        thing_type: {
          hint: "e.g. pitch decks",
          chips: [
            "pitch decks",
            "products",
            "portfolios",
            "writing",
            "brand work",
            "code",
          ],
          required: true,
        },
        proof: {
          hint: "e.g. raised money",
          chips: [
            "raised money",
            "shipped a product",
            "hired designers",
            "published",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. 3",
          chips: ["1", "3", "5"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I'll give honest feedback on pitch decks. I've raised money. I can review up to 3.",
      exampleSlots: {
        thing_type: "pitch decks",
        proof: "raised money",
        how_much: "3",
      },
    },
  },

  // ── 8. Learn something / Teach something ────────────────────
  {
    key: "learning",
    order: 8,
    defaultRow: true,
    dreamChip: "Learn something",
    giveChip: "Teach something",
    meaning: "A skill you want, or a program you want into.",
    subTemplates: [
      {
        key: "skill",
        label: "A skill",
        dream: {
          id: "dream.learning.skill",
          sentence:
            "I want to learn {skill} well enough to {do_what} by {when}.",
          secondPerson:
            "You want to learn {skill} well enough to {do_what} by {when}.",
          slots: {
            skill: {
              hint: "e.g. code",
              chips: [
                "code",
                "sell",
                "design",
                "public speaking",
                "AI tools", // copy-ok: a topic attendees choose, not product copy
                "investing",
                "a language",
              ],
              required: true,
            },
            do_what: {
              hint: "e.g. build my own site",
              chips: [],
              required: true,
            },
            when: {
              hint: "e.g. spring",
              chips: ["spring", "summer", "the end of the year"],
              required: true,
            },
          },
          doneWhen: {
            default: "I can do the thing on my own",
            options: ["I can do the thing on my own"],
          },
          typedOnly: ["do_what"],
          example:
            "I want to learn code well enough to build my own site by spring.",
          exampleSlots: {
            skill: "code",
            do_what: "build my own site",
            when: "spring",
          },
        },
      },
      {
        key: "program",
        label: "Into a program",
        dream: {
          id: "dream.learning.program",
          sentence: "I want to get into {program} and need {help}.",
          secondPerson: "You want to get into {program} and need {help}.",
          slots: {
            program: {
              hint: "e.g. the RISD design MFA",
              chips: [],
              required: true,
            },
            help: {
              hint: "e.g. an alum to talk to",
              chips: [
                "an alum to talk to",
                "feedback on my application",
                "a recommendation",
                "an intro to admissions",
              ],
              required: true,
            },
          },
          doneWhen: {
            default: "accepted",
            options: ["accepted", "an alum on a call with me"],
          },
          typedOnly: ["program"],
          example:
            "I want to get into the RISD design MFA and need an alum to talk to.",
          exampleSlots: {
            program: "the RISD design MFA",
            help: "an alum to talk to",
          },
        },
      },
    ],
    dream: {
      id: "dream.learning",
      sentence: "I want to learn {skill} well enough to {do_what} by {when}.",
      secondPerson:
        "You want to learn {skill} well enough to {do_what} by {when}.",
      slots: {
        skill: {
          hint: "e.g. code",
          chips: [
            "code",
            "sell",
            "design",
            "public speaking",
            "AI tools", // copy-ok: a topic attendees choose, not product copy
            "investing",
            "a language",
          ],
          required: true,
        },
        do_what: {
          hint: "e.g. build my own site",
          chips: [],
          required: true,
        },
        when: {
          hint: "e.g. spring",
          chips: ["spring", "summer", "the end of the year"],
          required: true,
        },
      },
      doneWhen: {
        default: "I can do the thing on my own",
        options: ["I can do the thing on my own"],
      },
      typedOnly: ["do_what"],
      example:
        "I want to learn code well enough to build my own site by spring.",
      exampleSlots: {
        skill: "code",
        do_what: "build my own site",
        when: "spring",
      },
    },
    give: {
      id: "give.learning",
      sentence:
        "I can {action} {what} because I {proof}. I can offer {how_much}.",
      secondPerson:
        "You can {action} {what} because you {proof}. You can offer {how_much}.",
      slots: {
        action: {
          hint: "e.g. teach",
          chips: ["teach", "tutor", "advise on getting into"],
          required: true,
        },
        what: {
          hint: "e.g. code",
          chips: [
            "code",
            "design",
            "sales",
            "public speaking",
            "a grad program I attended",
          ],
          required: true,
        },
        proof: {
          hint: "e.g. do it for a living",
          chips: [
            "do it for a living",
            "taught it for 3 years",
            "got in myself",
            "built my career on it",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. one session",
          chips: ["one session", "weekly for a month", "answers by text"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I can teach code because I do it for a living. I can offer weekly for a month.",
      exampleSlots: {
        action: "teach",
        what: "code",
        proof: "do it for a living",
        how_much: "weekly for a month",
      },
    },
  },

  // ── 9. Meet someone specific / Make intros ──────────────────
  {
    key: "intro",
    order: 9,
    defaultRow: true,
    dreamChip: "Meet someone specific",
    giveChip: "Make intros",
    meaning: "A specific person or company you want to reach.",
    subTemplates: null,
    dream: {
      id: "dream.intro",
      sentence: "I want to meet {target} so I can {ask}.",
      secondPerson: "You want to meet {target} so you can {ask}.",
      slots: {
        target: {
          hint: "a person, role, or company, e.g. the head of design at IDEO",
          chips: [],
          required: true,
        },
        ask: {
          hint: "e.g. ask how they got there",
          chips: [
            "pitch them something",
            "ask how they got there",
            "show them what I built",
            "ask about working there",
          ],
          required: true,
        },
      },
      doneWhen: {
        default: "one reply from them",
        options: ["one reply from them", "one meeting booked"],
      },
      typedOnly: ["target"],
      example:
        "I want to meet the head of design at IDEO so I can ask about working there.",
      exampleSlots: {
        target: "the head of design at IDEO",
        ask: "ask about working there",
      },
    },
    give: {
      id: "give.intro",
      sentence:
        "I know {who} at {org} and can intro people who {proof}. I can do up to {how_much}.",
      secondPerson:
        "You know {who} at {org} and can intro people who {proof}. You can do up to {how_much}.",
      slots: {
        who: {
          hint: "e.g. the design lead",
          chips: [
            "the design lead",
            "a partner",
            "the founder",
            "someone on the team",
          ],
          required: true,
        },
        org: {
          hint: "e.g. IDEO",
          chips: [],
          required: true,
        },
        proof: {
          hint: "e.g. have a real ask, not a coffee chat",
          chips: [
            "are building in their space",
            "want to work there",
            "have a real ask, not a coffee chat",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. 3",
          chips: ["1", "3", "5"],
          required: true,
        },
      },
      typedOnly: ["org"],
      example:
        "I know the design lead at IDEO and can intro people who have a real ask, not a coffee chat. I can do up to 3.",
      exampleSlots: {
        who: "the design lead",
        org: "IDEO",
        proof: "have a real ask, not a coffee chat",
        how_much: "3",
      },
    },
  },

  // ── 10. Get guidance / Share what I know ─────────────────────
  {
    key: "advice",
    order: 10,
    defaultRow: true,
    dreamChip: "Get guidance",
    giveChip: "Share what I know",
    meaning: "One conversation with someone who knows the topic.",
    subTemplates: null,
    dream: {
      id: "dream.advice",
      sentence:
        "I need a {length} conversation with someone who knows {topic} to answer: {question}",
      secondPerson:
        "You need a {length} conversation with someone who knows {topic} to answer: {question}",
      slots: {
        length: {
          hint: "e.g. 30-minute",
          chips: ["15-minute", "30-minute", "one-hour"],
          required: true,
        },
        topic: {
          hint: "e.g. pricing",
          chips: [
            "startup law",
            "pricing",
            "fundraising",
            "making hardware",
            "real estate",
            "taxes",
            "hiring",
          ],
          required: true,
        },
        question: {
          hint: "your real question, e.g. how do I find a factory for 500 units",
          chips: [],
          required: true,
        },
      },
      doneWhen: {
        default: "my question is answered and I know my next step",
        options: ["my question is answered and I know my next step"],
      },
      typedOnly: ["question"],
      example:
        "I need a 30-minute conversation with someone who knows making hardware to answer: how do I find a factory for 500 units",
      exampleSlots: {
        length: "30-minute",
        topic: "making hardware",
        question: "how do I find a factory for 500 units",
      },
    },
    give: {
      id: "give.advice",
      sentence:
        "I can answer questions about {topic}. I've {proof}. I can offer up to {how_much} calls.",
      secondPerson:
        "You can answer questions about {topic}. You've {proof}. You can offer up to {how_much} calls.",
      slots: {
        topic: {
          hint: "e.g. pricing",
          chips: [
            "startup law",
            "pricing",
            "fundraising",
            "making hardware",
            "real estate",
            "taxes",
            "hiring",
          ],
          required: true,
        },
        proof: {
          hint: "e.g. 10 years doing this",
          chips: [
            "10 years doing this",
            "advised 20+ founders",
            "done it at 3 companies",
            "practice this professionally",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. 3",
          chips: ["1", "3", "5"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I can answer questions about pricing. I've advised 20+ founders. I can offer up to 3 calls.",
      exampleSlots: {
        topic: "pricing",
        proof: "advised 20+ founders",
        how_much: "3",
      },
    },
  },

  // ── 11. Get something made / Make things ─────────────────────
  {
    key: "help",
    order: 11,
    defaultRow: true,
    dreamChip: "Get something made",
    giveChip: "Make things",
    meaning: "Someone to actually do a piece of work.",
    subTemplates: null,
    dream: {
      id: "dream.help",
      sentence:
        "I need someone to {do_what} my {thing} by {when}. I can offer {terms}.",
      secondPerson:
        "You need someone to {do_what} your {thing} by {when}. You can offer {terms}.",
      slots: {
        do_what: {
          hint: "e.g. build",
          chips: ["design", "build", "write", "shoot", "edit", "fix", "set up"],
          required: true,
        },
        thing: {
          hint: "e.g. website",
          chips: [
            "logo",
            "website",
            "MVP",
            "video",
            "pitch copy",
            "my bookkeeping",
            "Shopify store",
          ],
          required: true,
        },
        when: {
          hint: "e.g. this month",
          chips: ["next week", "this month", "in October", "end of the year"],
          required: true,
        },
        terms: {
          hint: "e.g. pay",
          chips: ["pay", "a trade", "equity", "credit and a favor back"],
          required: true,
        },
      },
      doneWhen: {
        default: "the thing is finished and in my hands",
        options: ["the thing is finished and in my hands"],
      },
      typedOnly: [],
      example:
        "I need someone to build my website by in October. I can offer pay.",
      exampleSlots: {
        do_what: "build",
        thing: "website",
        when: "in October",
        terms: "pay",
      },
    },
    give: {
      id: "give.help",
      sentence: "I can {do_what} {thing_type} for {who}. Terms: {how_much}.",
      secondPerson:
        "You can {do_what} {thing_type} for {who}. Terms: {how_much}.",
      slots: {
        do_what: {
          hint: "e.g. build",
          chips: ["design", "build", "write", "shoot", "edit", "fix"],
          required: true,
        },
        thing_type: {
          hint: "e.g. websites",
          chips: [
            "logos",
            "websites",
            "MVPs",
            "video",
            "copy",
            "Shopify stores",
          ],
          required: true,
        },
        who: {
          hint: "e.g. early founders",
          chips: [
            "early founders",
            "nonprofits",
            "creators",
            "small businesses",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. paid",
          chips: [
            "free for the right person",
            "a trade",
            "paid",
            "discounted for this room",
          ],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I can build websites for early founders. Terms: discounted for this room.",
      exampleSlots: {
        do_what: "build",
        thing_type: "websites",
        who: "early founders",
        how_much: "discounted for this room",
      },
    },
  },

  // ── 12. Get in front of people / Share my audience ───────────
  {
    key: "partners",
    order: 12,
    defaultRow: true,
    dreamChip: "Get in front of people",
    giveChip: "Share my audience",
    meaning: "A company that puts what you make in front of people.",
    subTemplates: null,
    dream: {
      id: "dream.partners",
      sentence:
        "I want {partner_type} who can put my {product} in front of {audience}.",
      secondPerson:
        "You want {partner_type} who can put your {product} in front of {audience}.",
      slots: {
        partner_type: {
          hint: "e.g. a shop that would stock it",
          chips: [
            "a company that can sell it for me",
            "a shop that would stock it",
            "a writer who covers this",
            "a brand to team up with",
            "a platform to plug into",
          ],
          required: true,
          jargonChips: ["a distribution partner"],
        },
        product: {
          hint: "e.g. bracelet",
          chips: [],
          required: true,
        },
        audience: {
          hint: "e.g. college students",
          chips: [
            "college students",
            "parents",
            "gym-goers",
            "founders",
            "people who buy for companies",
          ],
          required: true,
          jargonChips: ["HR buyers"],
        },
      },
      doneWhen: {
        default: "one partner conversation that leads to a yes or no",
        options: [
          "one partner conversation that leads to a yes or no",
          "one signed partnership",
          "one feature or listing live",
        ],
      },
      typedOnly: ["product"],
      example:
        "I want a shop that would stock it who can put my bracelet in front of college students.",
      exampleSlots: {
        partner_type: "a shop that would stock it",
        product: "bracelet",
        audience: "college students",
      },
    },
    give: {
      id: "give.partners",
      sentence:
        "I can put {thing_type} in front of {audience} through my {channel}. Reach: {how_much}.",
      secondPerson:
        "You can put {thing_type} in front of {audience} through your {channel}. Reach: {how_much}.",
      slots: {
        thing_type: {
          hint: "e.g. consumer products",
          chips: [
            "consumer products",
            "software",
            "books",
            "events",
            "creators",
          ],
          required: true,
        },
        audience: {
          hint: "e.g. college students",
          chips: [
            "college students",
            "parents",
            "gym-goers",
            "founders",
            "people who buy for companies",
          ],
          required: true,
          jargonChips: ["HR buyers"],
        },
        channel: {
          hint: "e.g. newsletter",
          chips: [
            "company",
            "newsletter",
            "store",
            "podcast",
            "platform",
            "publication",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. 50,000",
          chips: ["500", "5,000", "50,000", "500,000"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I can put consumer products in front of college students through my newsletter. Reach: 50,000.",
      exampleSlots: {
        thing_type: "consumer products",
        audience: "college students",
        channel: "newsletter",
        how_much: "50,000",
      },
    },
  },

  // ── 13. Get something made / Make things ─────────────────────
  {
    key: "collab",
    order: 13,
    defaultRow: true,
    dreamChip: "Get something made",
    giveChip: "Make things",
    meaning: "A creative project that needs another maker.",
    subTemplates: null,
    dream: {
      id: "dream.collab",
      sentence:
        "I'm making {project}. I want {role} to {do_what} with me, {when}.",
      secondPerson:
        "You're making {project}. You want {role} to {do_what} with you, {when}.",
      slots: {
        project: {
          hint: "e.g. a short film",
          chips: [
            "a short film",
            "an album",
            "a book",
            "a live show",
            "a clothing drop",
            "a podcast",
          ],
          required: true,
        },
        role: {
          hint: "e.g. a photographer",
          chips: [
            "a director",
            "a producer",
            "a writer",
            "a photographer",
            "a musician",
            "a co-host",
            "an illustrator",
          ],
          required: true,
        },
        do_what: {
          hint: "e.g. shoot",
          chips: ["shoot", "write", "produce", "perform", "design"],
          required: true,
        },
        when: {
          hint: "e.g. this fall",
          chips: [
            "this fall",
            "this winter",
            "in the next 3 months",
            "no rush",
          ],
          required: true,
        },
      },
      doneWhen: {
        default: "one collaborator committed and the first session is done",
        options: ["one collaborator committed and the first session is done"],
      },
      typedOnly: [],
      example:
        "I'm making a short film. I want a photographer to shoot with me, this fall.",
      exampleSlots: {
        project: "a short film",
        role: "a photographer",
        do_what: "shoot",
        when: "this fall",
      },
    },
    give: {
      id: "give.collab",
      sentence:
        "I'm {role} open to working on {project_type}. I'm free {how_much}.",
      secondPerson:
        "You're {role} open to working on {project_type}. You're free {how_much}.",
      slots: {
        role: {
          hint: "e.g. a photographer",
          chips: [
            "a director",
            "a producer",
            "a writer",
            "a photographer",
            "a musician",
            "an illustrator",
          ],
          required: true,
        },
        project_type: {
          hint: "e.g. short films",
          chips: ["short films", "music", "books", "live shows", "podcasts"],
          required: true,
        },
        how_much: {
          hint: "e.g. weekends",
          chips: ["for one project", "this season", "weekends", "open"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I'm a photographer open to working on short films. I'm free weekends.",
      exampleSlots: {
        role: "a photographer",
        project_type: "short films",
        how_much: "weekends",
      },
    },
  },

  // ── 14. Borrow space or gear / Lend space or gear ────────────
  {
    key: "space_tools",
    order: 14,
    defaultRow: true,
    dreamChip: "Borrow space or gear",
    giveChip: "Lend space or gear",
    meaning: "A place, equipment, credits, or a vehicle.",
    subTemplates: null,
    dream: {
      id: "dream.space_tools",
      sentence: "I need {what} in {where} for {how_long} to {purpose}.",
      secondPerson: "You need {what} in {where} for {how_long} to {purpose}.",
      slots: {
        what: {
          hint: "e.g. a venue",
          chips: [
            "a desk",
            "a studio",
            "a venue",
            "camera gear",
            "software credits",
            "a car",
            "a place to stay",
          ],
          required: true,
        },
        where: {
          hint: "e.g. LA",
          chips: [],
          required: true,
        },
        how_long: {
          hint: "e.g. a night",
          chips: ["a day", "a week", "a month", "ongoing"],
          required: true,
        },
        purpose: {
          hint: "e.g. host a 40-person dinner",
          chips: [],
          required: true,
        },
      },
      doneWhen: {
        default: "I have access to it by the date I need it",
        options: ["I have access to it by the date I need it"],
      },
      typedOnly: ["where", "purpose"],
      example: "I need a venue in LA for a day to host a 40-person dinner.",
      exampleSlots: {
        what: "a venue",
        where: "LA",
        how_long: "a day",
        purpose: "host a 40-person dinner",
      },
    },
    give: {
      id: "give.space_tools",
      sentence: "I can share {what} in {where} for {how_much}. I {proof}.",
      secondPerson:
        "You can share {what} in {where} for {how_much}. You {proof}.",
      slots: {
        what: {
          hint: "e.g. a studio",
          chips: [
            "a spare desk",
            "a studio",
            "a venue",
            "camera gear",
            "software credits",
            "a guest room",
          ],
          required: true,
        },
        where: {
          hint: "e.g. Brooklyn",
          chips: [],
          required: true,
        },
        how_much: {
          hint: "e.g. a week",
          chips: ["a day", "a week", "a month", "ongoing"],
          required: true,
        },
        proof: {
          hint: "e.g. own the space",
          chips: [
            "own the space",
            "have run it for years",
            "have credits I do not use",
          ],
          required: true,
        },
      },
      typedOnly: ["where"],
      example: "I can share a studio in Brooklyn for a week. I own the space.",
      exampleSlots: {
        what: "a studio",
        where: "Brooklyn",
        how_much: "a week",
        proof: "own the space",
      },
    },
  },

  // ── 15. Get in front of people / Share my audience ───────────
  {
    key: "stage",
    order: 15,
    defaultRow: true,
    dreamChip: "Get in front of people",
    giveChip: "Share my audience",
    meaning: "An audience: speaking, podcasts, newsletters, panels.",
    subTemplates: null,
    dream: {
      id: "dream.stage",
      sentence:
        "I want to {action} on {stage_type} reaching {audience} to talk about {topic}.",
      secondPerson:
        "You want to {action} on {stage_type} reaching {audience} to talk about {topic}.",
      slots: {
        action: {
          hint: "e.g. be a guest",
          chips: ["speak", "be a guest", "be featured"],
          required: true,
        },
        stage_type: {
          hint: "e.g. a podcast",
          chips: [
            "a conference",
            "a podcast",
            "a newsletter",
            "a panel",
            "a campus event",
            "a community",
          ],
          required: true,
        },
        audience: {
          hint: "e.g. founders",
          chips: ["founders", "students", "designers", "investors", "parents"],
          required: true,
        },
        topic: {
          hint: "e.g. building in public",
          chips: [],
          required: true,
        },
      },
      doneWhen: {
        default: "one booked slot",
        options: ["one booked slot"],
      },
      typedOnly: ["topic"],
      example:
        "I want to be a guest on a podcast reaching founders to talk about building in public.",
      exampleSlots: {
        action: "be a guest",
        stage_type: "a podcast",
        audience: "founders",
        topic: "building in public",
      },
    },
    give: {
      id: "give.stage",
      sentence:
        "I run {stage_type} reaching {audience}. I can feature people who {proof}. I have {how_much}.",
      secondPerson:
        "You run {stage_type} reaching {audience}. You can feature people who {proof}. You have {how_much}.",
      slots: {
        stage_type: {
          hint: "e.g. a podcast",
          chips: [
            "a conference",
            "a podcast",
            "a newsletter",
            "a panel",
            "a community",
          ],
          required: true,
        },
        audience: {
          hint: "e.g. founders",
          chips: ["founders", "students", "designers", "investors", "parents"],
          required: true,
        },
        proof: {
          hint: "e.g. have a real story",
          chips: [
            "have a real story",
            "are building in this space",
            "can teach my audience something",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. 3 slots",
          chips: ["1 slot", "3 slots", "a slot a month"],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I run a podcast reaching founders. I can feature people who have a real story. I have 3 slots.",
      exampleSlots: {
        stage_type: "a podcast",
        audience: "founders",
        proof: "have a real story",
        how_much: "3 slots",
      },
    },
  },

  // ── 16. Life / Life ──────────────────────────────────────────
  {
    key: "life",
    order: 16,
    defaultRow: true,
    dreamChip: "Life",
    giveChip: "Life",
    meaning: "Moving, health, travel, family, a big goal, your people.",
    subTemplates: [
      {
        key: "move",
        label: "Moving",
        dream: {
          id: "dream.life.move",
          sentence: "I'm moving to {city} in {when} and need {what}.",
          secondPerson: "You're moving to {city} in {when} and need {what}.",
          slots: {
            city: {
              hint: "e.g. LA",
              chips: [],
              required: true,
            },
            when: {
              hint: "e.g. September",
              chips: ["next month", "September", "the new year"],
              required: true,
            },
            what: {
              hint: "e.g. people to know",
              chips: [
                "a place to live",
                "people to know",
                "a job lead",
                "someone to show me around",
              ],
              required: true,
            },
          },
          doneWhen: {
            default: "one concrete thing is in place before I move",
            options: ["one concrete thing is in place before I move"],
          },
          typedOnly: ["city"],
          example: "I'm moving to LA in September and need people to know.",
          exampleSlots: {
            city: "LA",
            when: "September",
            what: "people to know",
          },
        },
      },
      {
        key: "health",
        label: "Health",
        dream: {
          id: "dream.life.health",
          sentence: "I want to {goal} by {when} and need {what}.",
          secondPerson: "You want to {goal} by {when} and need {what}.",
          slots: {
            goal: {
              hint: "e.g. run a marathon",
              chips: [
                "run a marathon",
                "get strong",
                "fix my sleep",
                "eat better",
              ],
              required: true,
            },
            when: {
              hint: "e.g. next year",
              chips: ["3 months", "6 months", "next year"],
              required: true,
            },
            what: {
              hint: "e.g. a training partner",
              chips: [
                "a trainer",
                "a training partner",
                "a plan",
                "someone who's done it",
              ],
              required: true,
            },
          },
          doneWhen: {
            default: "one concrete thing is in place by the date I set",
            options: ["one concrete thing is in place by the date I set"],
          },
          typedOnly: [],
          example:
            "I want to run a marathon by next year and need a training partner.",
          exampleSlots: {
            goal: "run a marathon",
            when: "next year",
            what: "a training partner",
          },
        },
      },
      {
        key: "travel",
        label: "Travel",
        dream: {
          id: "dream.life.travel",
          sentence: "I want to {trip} in {when} and need {what}.",
          secondPerson: "You want to {trip} in {when} and need {what}.",
          slots: {
            trip: {
              hint: "e.g. hike the Dolomites",
              chips: [],
              required: true,
            },
            when: {
              hint: "e.g. the fall",
              chips: ["this summer", "the fall", "next year"],
              required: true,
            },
            what: {
              hint: "e.g. someone who's been",
              chips: [
                "a host",
                "a guide",
                "a travel partner",
                "someone who's been",
              ],
              required: true,
            },
          },
          doneWhen: {
            default: "one concrete thing is in place before I go",
            options: ["one concrete thing is in place before I go"],
          },
          typedOnly: ["trip"],
          example:
            "I want to hike the Dolomites in the fall and need someone who's been.",
          exampleSlots: {
            trip: "hike the Dolomites",
            when: "the fall",
            what: "someone who's been",
          },
        },
      },
      {
        key: "family",
        label: "Family",
        dream: {
          id: "dream.life.family",
          sentence: "I need help with {what} in {where}.",
          secondPerson: "You need help with {what} in {where}.",
          slots: {
            what: {
              hint: "e.g. finding a school",
              chips: [
                "childcare",
                "eldercare",
                "finding a school",
                "parenting a teenager",
                "a family doctor",
              ],
              required: true,
            },
            where: {
              hint: "e.g. Brooklyn",
              chips: [],
              required: true,
            },
          },
          doneWhen: {
            default: "one person I trust is in place",
            options: ["one person I trust is in place"],
          },
          typedOnly: ["where"],
          example: "I need help with finding a school in Brooklyn.",
          exampleSlots: {
            what: "finding a school",
            where: "Brooklyn",
          },
        },
      },
      {
        key: "milestone",
        label: "A big goal",
        dream: {
          id: "dream.life.milestone",
          sentence: "I want to {do_what} by {when} and need {what}.",
          secondPerson: "You want to {do_what} by {when} and need {what}.",
          slots: {
            do_what: {
              hint: "e.g. write my book",
              chips: [
                "write my book",
                "take a sabbatical",
                "learn to cook",
                "start a garden",
              ],
              required: true,
            },
            when: {
              hint: "e.g. next year",
              chips: ["3 months", "this year", "next year"],
              required: true,
            },
            what: {
              hint: "e.g. someone to check on me weekly",
              chips: [
                "someone who's done it",
                "an accountability partner",
                "a plan",
                "someone to check on me weekly",
              ],
              required: true,
            },
          },
          doneWhen: {
            default: "one concrete thing is in place by the date I set",
            options: ["one concrete thing is in place by the date I set"],
          },
          typedOnly: [],
          example:
            "I want to write my book by next year and need someone to check on me weekly.",
          exampleSlots: {
            do_what: "write my book",
            when: "next year",
            what: "someone to check on me weekly",
          },
        },
      },
      {
        key: "people",
        label: "My people",
        dream: {
          id: "dream.life.people",
          sentence: "I want to meet {number} {kind} who {shared}.",
          secondPerson: "You want to meet {number} {kind} who {shared}.",
          slots: {
            number: {
              hint: "e.g. 3",
              chips: ["1", "3", "5"],
              required: true,
            },
            kind: {
              hint: "e.g. other parent founders",
              chips: [],
              required: true,
            },
            shared: {
              hint: "e.g. just moved here too",
              chips: [
                "live near me",
                "are at my stage",
                "are into the same things",
                "just moved here too",
              ],
              required: true,
            },
          },
          doneWhen: {
            default: "we've hung out twice",
            options: ["we've hung out twice", "one person I'd text again"],
          },
          typedOnly: ["kind"],
          example: "I want to meet 3 other designers who just moved here too.",
          exampleSlots: {
            number: "3",
            kind: "other designers",
            shared: "just moved here too",
          },
        },
      },
      {
        key: "partner",
        label: "A goal partner",
        dream: {
          id: "dream.life.partner",
          sentence: "I want a partner to {do_what} with, {cadence}.",
          secondPerson: "You want a partner to {do_what} with, {cadence}.",
          slots: {
            do_what: {
              hint: "e.g. practice interviews",
              chips: [
                "train",
                "practice interviews",
                "write",
                "study",
                "build a habit",
              ],
              required: true,
            },
            cadence: {
              hint: "e.g. weekly",
              chips: ["weekly", "a few times a week", "once a month"],
              required: true,
            },
          },
          doneWhen: {
            default: "we've met twice",
            options: ["we've met twice", "one person committed"],
          },
          typedOnly: [],
          example: "I want a partner to practice interviews with, weekly.",
          exampleSlots: {
            do_what: "practice interviews",
            cadence: "weekly",
          },
        },
      },
    ],
    dream: {
      id: "dream.life",
      sentence: "I'm moving to {city} in {when} and need {what}.",
      secondPerson: "You're moving to {city} in {when} and need {what}.",
      slots: {
        city: {
          hint: "e.g. LA",
          chips: [],
          required: true,
        },
        when: {
          hint: "e.g. September",
          chips: ["next month", "September", "the new year"],
          required: true,
        },
        what: {
          hint: "e.g. people to know",
          chips: [
            "a place to live",
            "people to know",
            "a job lead",
            "someone to show me around",
          ],
          required: true,
        },
      },
      doneWhen: {
        default: "one concrete thing is in place before I move",
        options: ["one concrete thing is in place before I move"],
      },
      typedOnly: ["city"],
      example: "I'm moving to LA in September and need people to know.",
      exampleSlots: {
        city: "LA",
        when: "September",
        what: "people to know",
      },
    },
    give: {
      id: "give.life",
      sentence:
        "I can help with {what} because I {proof}. I can offer {how_much}.",
      secondPerson:
        "You can help with {what} because you {proof}. You can offer {how_much}.",
      slots: {
        what: {
          hint: "e.g. moving to a new city",
          chips: [
            "moving to a new city",
            "training with you",
            "practicing together",
            "meeting people",
            "parenting",
            "travel",
          ],
          required: true,
        },
        proof: {
          hint: "e.g. have lived there 10 years",
          chips: [
            "have lived there 10 years",
            "am a trainer",
            "raised three kids",
            "travel there every year",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. intros to my people",
          chips: [
            "a call",
            "a dinner at my place",
            "intros to my people",
            "you can stay with us",
          ],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "I can help with moving to a new city because I have lived there 10 years. I can offer intros to my people.",
      exampleSlots: {
        what: "moving to a new city",
        proof: "have lived there 10 years",
        how_much: "intros to my people",
      },
    },
  },

  // ── 17. My cause / Give time or money ────────────────────────
  {
    key: "impact",
    order: 17,
    defaultRow: true,
    dreamChip: "My cause",
    giveChip: "Give time or money",
    meaning: "A cause, a nonprofit, a community effort.",
    subTemplates: null,
    dream: {
      id: "dream.impact",
      sentence: "I'm {action} {cause} and need {what}.",
      secondPerson: "You're {action} {cause} and need {what}.",
      slots: {
        action: {
          hint: "e.g. starting",
          chips: ["starting", "running", "joining"],
          required: true,
        },
        cause: {
          hint: "e.g. a summer program for first-gen students",
          chips: [],
          required: true,
        },
        what: {
          hint: "e.g. volunteers",
          chips: [
            "volunteers",
            "donors",
            "board members",
            "a partner organization",
            "advice from someone who's done it",
          ],
          required: true,
          jargonChips: ["a fiscal sponsor"],
        },
      },
      doneWhen: {
        default: "one committed person",
        options: [
          "one committed person",
          "one partner organization signed on",
          "the first dollars in",
        ],
      },
      typedOnly: ["cause"],
      example:
        "I'm starting a summer program for first-gen students and need a partner organization.",
      exampleSlots: {
        action: "starting",
        cause: "a summer program for first-gen students",
        what: "a partner organization",
      },
    },
    give: {
      id: "give.impact",
      sentence:
        "For causes in {area}, I can {action}. I've {proof}. I can give {how_much}.",
      secondPerson:
        "For causes in {area}, you can {action}. You've {proof}. You can give {how_much}.",
      slots: {
        area: {
          hint: "e.g. education",
          chips: [
            "education",
            "housing",
            "climate",
            "health",
            "the arts",
            "my neighborhood",
          ],
          required: true,
        },
        action: {
          hint: "e.g. join a board",
          chips: ["volunteer", "donate", "join a board", "open my network"],
          required: true,
        },
        proof: {
          hint: "e.g. sat on two boards",
          chips: [
            "sat on two boards",
            "run a foundation",
            "volunteered there for years",
            "know the funders here",
          ],
          required: true,
        },
        how_much: {
          hint: "e.g. a few hours a month",
          chips: [
            "a few hours a month",
            "one project",
            "a board seat",
            "a donation",
          ],
          required: true,
        },
      },
      typedOnly: [],
      example:
        "For causes in education, I can join a board. I've sat on two boards. I can give a board seat.",
      exampleSlots: {
        area: "education",
        action: "join a board",
        proof: "sat on two boards",
        how_much: "a board seat",
      },
    },
  },
];

// ── The free line ─────────────────────────────────────────────────────────────
// "Or just say it in your own words." What the attendee writes is classified
// into one of the 17 and loaded into that template, pre-filled. These generic
// shapes are the fallback when the classifier has nothing better.

const CUSTOM_DREAM: TemplateDef = {
  id: "dream.custom",
  sentence: "I want {what} from someone who {who}.",
  secondPerson: "You want {what} from someone who {who}.",
  slots: {
    what: { hint: "e.g. a place to store 40 boxes", chips: [], required: true },
    who: { hint: "e.g. has spare space", chips: [], required: true },
  },
  doneWhen: {
    default: "one clear next step I can take",
    options: [
      "one clear next step I can take",
      "an intro to the right person",
      "the thing is done",
    ],
  },
  typedOnly: ["what", "who"],
  example: "I want a place to store 40 boxes from someone who has spare space.",
  exampleSlots: {
    what: "a place to store 40 boxes",
    who: "has spare space",
  },
};

const CUSTOM_GIVE: TemplateDef = {
  id: "give.custom",
  sentence:
    "I can {what} for people who {who}. I've {proof}. I can do this for up to {how_much}.",
  secondPerson:
    "You can {what} for people who {who}. You've {proof}. You can do this for up to {how_much}.",
  slots: {
    what: { hint: "e.g. store boxes", chips: [], required: true },
    who: { hint: "e.g. are between homes", chips: [], required: true },
    proof: { hint: "e.g. got a dry garage", chips: [], required: true },
    how_much: { hint: "e.g. 3", chips: ["1", "3", "5"], required: true },
  },
  typedOnly: ["what", "who", "proof"],
  example:
    "I can store boxes for people who are between homes. I've got a dry garage. I can do this for up to 3.",
  exampleSlots: {
    what: "store boxes",
    who: "are between homes",
    proof: "got a dry garage",
    how_much: "3",
  },
};

// ── Config and lookups ────────────────────────────────────────────────────────

export const TEMPLATE_CONFIG: TemplateConfig = {
  templateVersion: TEMPLATE_VERSION,
  byWhenOptions: BY_WHEN_OPTIONS,
  categories: CATEGORIES,
  custom: { dream: CUSTOM_DREAM, give: CUSTOM_GIVE },
};

const BY_KEY = new Map<CategoryKey, CategoryDef>(
  CATEGORIES.map((c) => [c.key, c]),
);

export const getCategory = (key: CategoryKey): CategoryDef | undefined =>
  BY_KEY.get(key);

/** The 8 chips shown before the attendee taps "More". */
export const defaultRowCategories = (): CategoryDef[] =>
  CATEGORIES.filter((c) => c.defaultRow);

/** The 9 that sit behind "More". */
export const moreRowCategories = (): CategoryDef[] =>
  CATEGORIES.filter((c) => !c.defaultRow);

/**
 * Every category an event will show, in display order. Organizers can hide
 * categories that do not apply to their event (an accelerator might hide Life).
 */
export const visibleCategories = (hidden: CategoryKey[] = []): CategoryDef[] =>
  CATEGORIES.filter((c) => !hidden.includes(c.key));

/**
 * The template to render for a given selection. Falls back to the category's
 * base template when a sub-template key does not resolve.
 */
export function resolveTemplate(
  side: "dream" | "give",
  category: CategoryKey | null,
  subTemplate: string | null,
): TemplateDef {
  if (category === null) {
    return side === "dream" ? CUSTOM_DREAM : CUSTOM_GIVE;
  }
  const def = BY_KEY.get(category);
  if (!def) return side === "dream" ? CUSTOM_DREAM : CUSTOM_GIVE;

  // Sub-templates only vary the Dream side; Gives have one template per category.
  if (side === "dream" && subTemplate && def.subTemplates) {
    const sub = def.subTemplates.find((s) => s.key === subTemplate);
    if (sub) return sub.dream;
  }
  return side === "dream" ? def.dream : def.give;
}

export const customTemplate = (side: "dream" | "give"): TemplateDef =>
  side === "dream" ? CUSTOM_DREAM : CUSTOM_GIVE;

/** The chip label for a category on the given side. */
export const chipLabel = (def: CategoryDef, side: "dream" | "give"): string =>
  side === "dream" ? def.dreamChip : def.giveChip;

/**
 * Words whose first letter lies about their sound. "an hour", "an MVP",
 * "an HR lead", "an honest reaction".
 */
const VOWEL_SOUND = /^(hour|honest|honou?r|MVP|HR|SEO|MBA|NDA|RFP|8|11|18)/i;
const CONSONANT_SOUND = /^(uni|use|user|euro|one-|once)/i;

/**
 * Strips an article a typed value brought with it when the sentence already
 * supplies a determiner. Someone typing "an app that..." into "my {product}"
 * should read "my app that...", not "my an app that...".
 */
export function fitAfterDeterminer(before: string, value: string): string {
  if (!/\b(my|your|our|their|his|her|its)\s+$/i.test(before)) return value;
  return value.replace(/^\s*(a|an|the)\s+/i, "");
}

/** True when the value should be preceded by "an" rather than "a". */
function takesAn(value: string): boolean {
  const word = value.trim();
  if (!word) return false;
  if (VOWEL_SOUND.test(word)) return true;
  if (CONSONANT_SOUND.test(word)) return false;
  return /^[aeiou]/i.test(word);
}

/**
 * Fills a template sentence with the slots collected so far.
 *
 * Unfilled slots fall back to their hint, so a partial sentence still reads as
 * a sentence. Any literal article immediately before a slot is corrected
 * against the value that lands there, so no chip can be defeated by an "a"
 * that should have been an "an".
 */
export function renderSentence(
  template: TemplateDef,
  slots: Record<string, string>,
): string {
  const filled = template.sentence.replace(
    /\b(a|A|an|An) \{(\w+)\}/g,
    (_, article: string, key: string) => {
      const value = slots[key]?.trim() || template.slots[key]?.hint || key;
      const lower = article === "a" || article === "an";
      const corrected = takesAn(value) ? "an" : "a";
      return `${lower ? corrected : corrected[0].toUpperCase() + corrected.slice(1)} {${key}}`;
    },
  );

  return filled
    .replace(/(.{0,12})\{(\w+)\}/g, (_, before: string, key: string) => {
      const raw = slots[key]?.trim() || template.slots[key]?.hint || key;
      return before + fitAfterDeterminer(before, raw);
    })
    .replace(/ {2,}/g, " ")
    .trim();
}

/** Slot order as it appears in the sentence: the order to walk blanks in. */
export function slotOrder(template: TemplateDef): string[] {
  return [...template.sentence.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
}
