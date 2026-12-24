import type { Route } from "./+types/home";
import { allowPublicContent, loadOptionalCanSession, type DbSessionContext } from "../lib/auth.server";
import {
	listActiveAnnouncements,
	loadAnnouncementViewerContext,
} from "../lib/comms/announcements.server";
import { AnnouncementsPanel } from "../components/AnnouncementsPanel";
import {
  FingerPrintIcon,
  ArrowPathIcon,
  CloudArrowUpIcon,
  LockClosedIcon,
} from "@heroicons/react/24/outline";
import { CheckIcon } from "@heroicons/react/20/solid";
import { MinusSmallIcon, PlusSmallIcon } from "@heroicons/react/24/outline";
import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { siteConfig } from "../config/site";

const FEATURE_ICONS = [FingerPrintIcon, ArrowPathIcon, CloudArrowUpIcon, LockClosedIcon];

export async function loader({ context, request }: Route.LoaderArgs) {
	allowPublicContent("view_public");
	const db = context.cloudflare.env.DB;
	const session = await loadOptionalCanSession(request, context as DbSessionContext);
	const viewer = await loadAnnouncementViewerContext(db, session?.permissionUser ?? null);
	const announcements = await listActiveAnnouncements(db, viewer, "public");
	return { announcements };
}

export function meta() {
  return [
    { title: siteConfig.name },
    { name: "description", content: siteConfig.metaDescription },
  ];
}

function classNames(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { hero, featuresSection, features, membershipTiers, faqs, colors } = siteConfig;

  return (
    <>
      {loaderData.announcements?.length ? (
        <div className="border-b border-gray-200 bg-amber-50 px-6 py-4">
          <div className="mx-auto max-w-7xl">
            <AnnouncementsPanel items={loaderData.announcements} />
          </div>
        </div>
      ) : null}
      <div className="bg-white">
        <div
          className="relative isolate px-6 pt-14 lg:px-8 bg-cover bg-center min-h-[70vh]"
          style={{ backgroundImage: `url('${hero.image}')` }}
        >
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative z-10 mx-auto max-w-2xl py-24 sm:py-32 text-center text-white">
            {hero.announcement.text ? (
              <div className="mb-8 flex justify-center">
                <div className="rounded-full bg-white/90 px-3 py-1 text-sm leading-6 text-gray-900">
                  {hero.announcement.text}{" "}
                  {hero.announcement.href ? (
                    <a href={hero.announcement.href} className="font-semibold text-indigo-600">
                      {hero.announcement.linkText}
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{hero.title}</h1>
            <p className="mt-6 text-lg text-gray-200">{hero.subtitle}</p>
            <div className="mt-10 flex items-center justify-center gap-x-4">
              <a href={hero.primaryCta.href} className={colors.primaryCta}>
                {hero.primaryCta.text}
              </a>
              <a href={hero.secondaryCta.href} className={colors.secondaryCta}>
                {hero.secondaryCta.text} →
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl lg:text-center">
            <h2 className="text-base font-semibold leading-7 text-indigo-600">
              {featuresSection.subHeading}
            </h2>
            <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              {featuresSection.heading}
            </p>
            <p className="mt-6 text-lg leading-8 text-gray-600">{featuresSection.description}</p>
          </div>
          <h2 className="sr-only">Features</h2>
          <dl className="mx-auto mt-16 grid max-w-2xl grid-cols-1 gap-x-8 gap-y-10 sm:mt-20 lg:mx-0 lg:max-w-none lg:grid-cols-2 lg:gap-y-16">
            {features.map((feature, index) => {
              const Icon = FEATURE_ICONS[index % FEATURE_ICONS.length];
              return (
                <div key={feature.name} className="relative pl-16">
                  <dt className="text-base font-semibold leading-7 text-gray-900">
                    <div className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600">
                      <Icon aria-hidden="true" className="h-6 w-6 text-white" />
                    </div>
                    {feature.name}
                  </dt>
                  <dd className="mt-2 text-base leading-7 text-gray-600">{feature.description}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      </div>

      <div className="bg-gray-50 py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-base font-semibold leading-7 text-indigo-600">Membership</h2>
            <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
              Choose a membership type
            </p>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-gray-600">{siteConfig.tagline}</p>
          </div>
          <div className="isolate mx-auto mt-10 grid max-w-md grid-cols-1 gap-8 lg:mx-0 lg:max-w-none lg:grid-cols-2">
            {membershipTiers.map((tier) => (
              <div
                key={tier.id}
                className={classNames(
                  tier.featured ? "bg-gray-900 ring-gray-900" : "bg-white ring-gray-200",
                  "rounded-3xl p-8 ring-1 xl:p-10"
                )}
              >
                <h3
                  id={tier.id}
                  className={classNames(
                    tier.featured ? "text-white" : "text-gray-900",
                    "text-lg font-semibold leading-8"
                  )}
                >
                  {tier.name}
                </h3>
                <p
                  className={classNames(
                    tier.featured ? "text-gray-300" : "text-gray-600",
                    "mt-4 text-sm leading-6"
                  )}
                >
                  {tier.description}
                </p>
                <a
                  href={`/register?plan=${tier.planSlug}`}
                  aria-describedby={tier.id}
                  className={classNames(
                    tier.featured
                      ? "bg-white/10 text-white hover:bg-white/20"
                      : "bg-indigo-600 text-white hover:bg-indigo-500",
                    "mt-6 block rounded-md px-3 py-2 text-center text-sm font-semibold leading-6"
                  )}
                >
                  {tier.cta}
                </a>
                <ul
                  role="list"
                  className={classNames(
                    tier.featured ? "text-gray-300" : "text-gray-600",
                    "mt-8 space-y-3 text-sm leading-6"
                  )}
                >
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex gap-x-3">
                      <CheckIcon
                        aria-hidden="true"
                        className={classNames(
                          tier.featured ? "text-white" : "text-indigo-600",
                          "h-6 w-5 flex-none"
                        )}
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white">
        <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32 lg:px-8 lg:py-40">
          <div className="mx-auto max-w-4xl divide-y divide-gray-900/10">
            <h2 className="text-2xl font-bold leading-10 tracking-tight text-gray-900">
              Frequently asked questions
            </h2>
            <dl className="mt-10 space-y-6 divide-y divide-gray-900/10">
              {faqs.map((faq) => (
                <Disclosure key={faq.question} as="div" className="pt-6">
                  <dt>
                    <DisclosureButton className="group flex w-full items-start justify-between text-left text-gray-900">
                      <span className="text-base font-semibold leading-7">{faq.question}</span>
                      <span className="ml-6 flex h-7 items-center">
                        <PlusSmallIcon aria-hidden="true" className="h-6 w-6 group-data-[open]:hidden" />
                        <MinusSmallIcon
                          aria-hidden="true"
                          className="h-6 w-6 [.group:not([data-open])_&]:hidden"
                        />
                      </span>
                    </DisclosureButton>
                  </dt>
                  <DisclosurePanel as="dd" className="mt-2 pr-12">
                    <p className="text-base leading-7 text-gray-600 whitespace-pre-line">{faq.answer}</p>
                  </DisclosurePanel>
                </Disclosure>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </>
  );
}