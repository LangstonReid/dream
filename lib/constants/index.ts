/**
 * Application Constants
 * Use SCREAMING_SNAKE_CASE for all constants
 */

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";

export const DEFAULT_PAGE_SIZE = 10;

export const MAX_RETRY_COUNT = 3;

export const STALE_TIME_MS = 60 * 1000; // 1 minute

export const CACHE_TIME_MS = 5 * 60 * 1000; // 5 minutes

export const EVENT_CATEGORIES = [
  { value: "networking", label: "Networking" },
  { value: "conference", label: "Conference" },
  { value: "workshop", label: "Workshop" },
  { value: "social", label: "Social" },
  { value: "hackathon", label: "Hackathon" },
  { value: "summit", label: "Summit" },
  { value: "other", label: "Other" },
];

export const EVENT_TYPES = [
  { value: "co_work_session", label: "Co-Work Session" },
  { value: "founder_dinner", label: "Founder Dinner" },
  { value: "conference", label: "Conference" },
  { value: "hackathon", label: "Hackathon" },
  { value: "community_gathering", label: "Community Gathering" },
  { value: "accelerator_demo_day", label: "Accelerator Demo Day" },
  { value: "hacker_house", label: "Hacker House" },
  { value: "other", label: "Other" },
];

export const DREAM_GIVE_CATEGORIES = [
  { value: "travel", label: "Travel" },
  { value: "mentorship", label: "Mentorship" },
  { value: "career", label: "Career" },
  { value: "introductions", label: "Introductions" },
  { value: "funding", label: "Funding" },
  { value: "collaboration", label: "Collaboration" },
  { value: "other", label: "Other" },
];

export const OCCUPATION_OPTIONS = [
  { value: "founder_cofounder", label: "Founder / Co-founder" },
  {
    value: "startup_operator",
    label: "Startup Operator (COO, Chief of Staff)",
  },
  { value: "product_and_design", label: "Product & Design" },
  { value: "engineer_developer", label: "Engineer / Developer" },
  { value: "investor", label: "Investor (Angel / VC)" },
  { value: "advisor_mentor", label: "Advisor / Mentor" },
  { value: "sales_growth_gtm", label: "Sales & Growth / GTM" },
  { value: "marketing_brand", label: "Marketing & Brand" },
  { value: "student", label: "Student" },
  { value: "event_organizer", label: "Event Organizer" },
  { value: "content_creator", label: "Content Creator / Social Media" },
  { value: "other", label: "Other" },
];
