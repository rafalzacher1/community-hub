/**
 * Single source of truth for demo branding and marketing copy.
 * Forks customize this file; database columns for legacy profile fields remain until M5.
 */

export type SiteLink = { name: string; href: string };
export type SiteLinkGroup = { title: string; links: SiteLink[] };
export type SiteSocial = { name: string; href: string; icon: "github" | "x" | "linkedin" };

export const siteConfig = {
  name: "Community Hub",
  tagline: "A source-available template for membership-based communities",
  metaDescription: "Run your own community hub on Cloudflare Workers with members, pages, and mail.",

  logos: {
    header: "/img/common/white_logo.png",
    headerAlt: "Community Hub",
    footer: "/img/common/white_logo.png",
  },

  colors: {
    /** Tailwind utility class fragments used in templates. */
    primaryCta:
      "relative z-10 rounded-md bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
    secondaryCta:
      "relative z-10 rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-900 shadow-sm hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-300",
    accentRing: "focus:ring-indigo-500",
  },

  hero: {
    image: "/img/home/hero.webp",
    imageFallback: "/img/home/hero.jpg",
    announcement: {
      text: "Template demo — customize app/config/site.ts",
      href: "/about",
      linkText: "About this project",
    },
    title: "Build your community on Cloudflare",
    subtitle:
      "Members, dashboards, pages, and mail — local-first development with optional one-command remote setup.",
    primaryCta: { href: "/register", text: "Create account" },
    secondaryCta: { href: "/about", text: "Learn more" },
  },

  featuresSection: {
    heading: "Why join?",
    subHeading: "What you get",
    description:
      "This demo shows a typical hub: authenticated members, admin tools for content and mail, and registration flows you can tailor in code.",
  },

  features: [
    {
      name: "Member accounts",
      description: "Sign up, sign in, and manage profiles with session auth backed by Workers KV.",
    },
    {
      name: "Admin dashboard",
      description: "Manage users, pages, mail, and membership types when signed in as an admin.",
    },
    {
      name: "Extensible data",
      description: "D1 for relational data; optional custom registration fields return in a later milestone.",
    },
    {
      name: "Deployable template",
      description: "Develop locally without Cloudflare credentials; provision resources when you are ready.",
    },
  ],

  membershipTiers: [
    {
      name: "Member",
      id: "tier-member",
      description: "Default tier for new registrations in this demo.",
      features: ["Community access", "Profile", "Member-only content (when configured)"],
      featured: true,
      cta: "Join",
      planSlug: "member",
    },
    {
      name: "Contributor",
      id: "tier-contributor",
      description: "Example secondary tier — wire up in your fork as needed.",
      features: ["Everything in Member", "Project participation", "Newsletter"],
      featured: false,
      cta: "Register",
      planSlug: "contributor",
    },
  ],

  faqs: [
    {
      question: "What is Community Hub?",
      answer:
        "A neutral, source-available template for running a membership community on React Router and Cloudflare Workers. Use it as a starting point for your organization.",
    },
    {
      question: "Who can register?",
      answer: "Anyone can create a member account in this demo. Admins manage users and content from the dashboard.",
    },
    {
      question: "How do I sign up?",
      answer: "Open the registration page, choose a membership type, and enter your name, email, and password (12+ characters).",
    },
    {
      question: "Is this free to run?",
      answer:
        "Local development is free. Deploying to Cloudflare uses Workers free-tier defaults in the setup script; you control when to deploy.",
    },
  ],

  about: {
    headline: "About Community Hub",
    intro:
      "This project is a demo and starting point — not tied to any specific charity or industry. Replace copy in app/config/site.ts and grow features in your fork.",
    stats: [
      { label: "Runs on Workers, D1, and KV", value: "Stack" },
      { label: "Source-available licence (see LICENSE)", value: "Licence" },
    ],
    team: [
      { name: "Alex Demo", role: "Template author", imageUrl: "https://i.pravatar.cc/256?u=alex-demo" },
      { name: "Sam Maintainer", role: "Community", imageUrl: "https://i.pravatar.cc/256?u=sam-maintainer" },
    ],
  },

  registration: {
    title: "Join the community",
    intro:
      "Create a member account. Only name, email, and password are required in this demo; extra questions come from membership types you configure as an admin.",
  },

  footer: {
    blurb: "A neutral demo footer — edit app/config/site.ts to match your organization.",
    linkGroups: [
      {
        title: "Product",
        links: [
          { name: "Home", href: "/" },
          { name: "Register", href: "/register" },
          { name: "About", href: "/about" },
        ],
      },
      {
        title: "Resources",
        links: [
          { name: "Login", href: "/login" },
          { name: "Dashboard", href: "/dashboard/profile" },
        ],
      },
    ] as SiteLinkGroup[],
    /** Empty by default — add { name, href, icon } entries to show social icons. */
    social: [] as SiteSocial[],
    address: undefined as string[] | undefined,
    copyright: `© ${new Date().getFullYear()} Community Hub. Demo template.`,
  },
} as const;

export type SiteConfig = typeof siteConfig;