import React from "react";
import type { Route } from "./+types/home";
import {
  FingerPrintIcon,
  ArrowPathIcon,
  CloudArrowUpIcon,
  LockClosedIcon,
} from "@heroicons/react/24/outline";
import { CheckIcon } from "@heroicons/react/20/solid";
import { MinusSmallIcon, PlusSmallIcon } from "@heroicons/react/24/outline";
import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";

export function meta() {
  return [
    { title: "Community Hub" },
    { name: "description", content: "Welcome to Community Hub" },
  ];
}

const heroContent = [
  {
    type: "announcement" as const,
    text: "Announcing our next round of funding.",
    link: { href: "#", text: "Read more" },
  },
  {
    type: "header" as const,
    title: "The UK's Student Space Charity",
  },
  {
    type: "cta" as const,
    primary: {
      href: "/register",
      text: "Get started",
      className:
        "relative z-10 rounded-md bg-red-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800",
    },
    secondary: {
      href: "/about",
      text: "Learn more",
      className:
        "relative z-10 rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-black shadow-sm hover:bg-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-300",
    },
  },
];

const featuresContent = {
  heading: "Why join?",
  subHeading: "Unlock your potential",
  description:
    "The community is dedicated to empowering the next generation of space leaders. As the UK's community hub, we offer hands-on opportunities to work on groundbreaking projects, connect with industry professionals, and gain the skills necessary to succeed in the space sector. With a focus on inclusivity, innovation, and real-world experience, Join us and be part of something meaningful. Join us today and be part of shaping the future of space!",
};

const features = [
  {
    name: "Empowering the Next Generation of Space Leaders",
    description:
      "The community provides resources, skills, and opportunities. From hands-on projects to networking, members build a strong foundation for the future.",
    icon: FingerPrintIcon,
  },
  {
    name: "Student-Led Projects and Innovation",
    description:
      "The community is driven by student initiatives, offering members the chance to work on real-world space projects. Whether it's developing CubeSats, competing in rocketry challenges, or conducting cutting-edge space research, students get the chance to actively contribute to space exploration and innovation.",
    icon: ArrowPathIcon,
  },
  {
    name: "Access to Industry Opportunities",
    description:
      "The community connects members with a wide network of professionals and organizations. Through events, mentorships, and collaboration, members gain valuable experience and connections.",
    icon: CloudArrowUpIcon,
  },
  {
    name: "Promoting Inclusivity and Diversity in Space",
    description:
      "The community is committed to inclusivity. We welcome people of all backgrounds and encourage diverse perspectives so everyone can contribute.",
    icon: LockClosedIcon,
  },
];

const tiers = [
  {
    name: "Member",
    id: "tier-member",
    description:
      "Join as a Member to access exclusive events, and career development opportunities in the space sector.",
    features: [
      "Exclusive Access to Events",
      "Hands-On Project Involvement",
      "Career Development",
      "Members-Only Resources",
      "Exclusive Online Community",
    ],
    featured: false,
    cta: "Join Now",
  },
  {
    name: "Alumni",
    id: "tier-alumni",
    description:
      "Stay connected as an Alumni and continue benefiting from networking, career support, and industry events.",
    features: [
      "Exclusive Networking Opportunities",
      "Career Support",
      "Alumni Directory",
      "Invitations to Events",
      "Invited to Contribute",
    ],
    featured: false,
    cta: "Stay Connected",
  },
  {
    name: "Branch",
    id: "tier-branch",
    description:
      "Become a Branch to access resources, funding, and collaboration opportunities for your university's space society.",
    features: [
      "Access to Resources",
      "Networking for Your Society",
      "Collaboration Opportunities",
      "Promotion and Visibility",
      "Exclusive Branch Support",
    ],
    featured: true,
    cta: "Get Started",
  },
];

const activities = [
  {
    source:
      "https://images.unsplash.com/photo-1582053433976-25c00369fc93?ixid=MXwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHw%3D&ixlib=rb-1.2.1&auto=format&fit=crop&w=512&q=80",
    alt: "",
    link: "#",
  },
];

const faqs = [
  {
    question: "What is this community?",
    answer:
      "the community (UK Students for the Exploration and Development of Space) is the UK's national student space society. We bring together students from universities across the UK who share a passion for space exploration, science, engineering, and technology. Our goal is to empower the next generation of space leaders by providing opportunities for hands-on projects, industry networking, and professional development.",
  },
  {
    question: "Who can join the community?",
    answer:
      "Anyone with an interest in space is welcome to join the community! Whether you're a student, recent graduate, or part of a university space society, the community is open to all individuals who want to engage with the space sector, participate in projects, and access career opportunities.",
  },
  {
    question: "How can I become a the community Member?",
    answer:
      "You can easily sign up by visiting our Membership page on the website. Fill out the registration form, choose your plan (e.g., Member, Alumni, or Branch), and start enjoying all the benefits the community has to offer! <a href='/register' class='text-red-600'>Click here to join!</a>",
  },
  {
    question: "Can I participate in the community projects as a Member?",
    answer:
      "Yes! As a Member, you can join various student-led space projects, such as CubeSats, rocketry challenges, and more. These projects are an excellent way to gain hands-on experience in space exploration and contribute to real-world innovations.",
  },
  {
    question: "Are there any costs associated with becoming a the community Member?",
    answer:
      "No, becoming a the community Member is completely free! We believe in making our community accessible to all students passionate about space, and there are no membership fees to join. As a Member, you get access to all of our resources, events, and opportunities without any cost.",
  },
  {
    question: "How can the community help me with my space career?",
    answer:
      "the community offers a wealth of resources to support your career, including access to internships, job opportunities, mentorship programs, and networking events. Our community of professionals and industry partners can help you build connections and gain valuable insight into the space sector.",
  },
  {
    question: "Can I volunteer with the community?",
    answer:
      "Yes! We welcome volunteers to help with organizing events, managing projects, or supporting our outreach initiatives. Volunteering with the community is a great way to gain experience, build your resume, and make an impact on the space community. <a href='/team' class='text-red-600'>Click here to learn more</a>",
  },
  {
    question: "How can I support the community if I'm not a Member?",
    answer:
      "Even if you're not a member, there are several ways you can support the community. You can make a donation to help fund our projects, events, and initiatives, enabling us to continue offering valuable opportunities to students. Organizations and companies can sponsor our events or student-led projects, helping to bring them to life and support the next generation of space leaders. Additionally, if you're in the space industry, you can partner with us to collaborate on research, events, or educational programs. Lastly, you can promote the community within your own networks to help raise awareness and expand our reach in the space community. <a href='/sponsors' class='text-red-600'>Click here to become a sponsor!</a>",
  },
];

function classNames(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export default function Home(_props: Route.ComponentProps) {
  return (
    <>
      {/* Hero */}
      <div className="bg-white">
        <div
          className="relative isolate px-6 pt-14 lg:px-8 bg-cover bg-center h-screen"
          style={{
            backgroundImage:
              "url('https://ukseds.org/ignition/wp-content/uploads/2021/08/ezgif-1-f88679c525c4.gif')",
          }}
        >
          <div className="absolute inset-0 bg-black opacity-50" />
          <div className="mx-auto max-w-2xl py-32 sm:py-48 lg:py-56">
            {heroContent.map((item, index) => {
              if (item.type === "announcement") {
                return (
                  <div
                    key={index}
                    className="hidden sm:mb-8 sm:flex sm:justify-center"
                  >
                    <div className="relative rounded-full px-3 py-1 text-sm leading-6 bg-white text-black hover:bg-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-200">
                      {item.text}{" "}
                      <a href={item.link.href} className="font-semibold text-red-600">
                        <span aria-hidden="true" className="absolute inset-0" />
                        {item.link.text} <span aria-hidden="true">&rarr;</span>
                      </a>
                    </div>
                  </div>
                );
              }
              if (item.type === "header") {
                return (
                  <div
                    key={index}
                    className="relative z-10 text-white text-4xl font-bold text-center"
                  >
                    <h1 className="text-5xl font-bold tracking-tight sm:text-8xl">
                      {item.title}
                    </h1>
                  </div>
                );
              }
              if (item.type === "cta") {
                return (
                  <div
                    key={index}
                    className="mt-10 flex items-center justify-center gap-x-6"
                  >
                    <a href={item.primary.href} className={item.primary.className}>
                      {item.primary.text}
                    </a>
                    <a
                      href={item.secondary.href}
                      className={item.secondary.className}
                    >
                      {item.secondary.text} <span aria-hidden="true">→</span>
                    </a>
                  </div>
                );
              }
              return null;
            })}
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[calc(100%-13rem)] -z-10 transform-gpu overflow-hidden blur-3xl sm:top-[calc(100%-30rem)]"
          >
            <div
              style={{
                clipPath:
                  "polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)",
              }}
              className="relative left-[calc(50%+3rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 bg-gradient-to-tr from-[#ff80b5] to-[#9089fc] opacity-30 sm:left-[calc(50%+36rem)] sm:w-[72.1875rem]"
            />
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="bg-gray-900 px-6 py-24 sm:py-32 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
            Merchandise & support
          </h2>
          <p className="mt-6 text-lg leading-8 text-gray-300">
            Explore our merchandise—every purchase supports community projects
            and events. Show your support and help the community grow.
          </p>
        </div>
        <div className="mx-auto max-w-2xl text-center mt-6">
          <a
            href="/shop"
            className="relative z-10 rounded-md bg-red-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800"
          >
            Go Shop
          </a>
        </div>
      </div>

      {/* Features */}
      <div className="bg-white py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl lg:text-center">
            <h2 className="text-base font-semibold leading-7 text-red-700">
              {featuresContent.subHeading}
            </h2>
            <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              {featuresContent.heading}
            </p>
            <p className="mt-6 text-lg leading-8 text-gray-600">
              {featuresContent.description}
            </p>
          </div>
          <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-4xl">
            <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-10 lg:max-w-none lg:grid-cols-2 lg:gap-y-16">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.name} className="relative pl-16">
                    <dt className="text-base font-semibold leading-7 text-gray-900">
                      <div className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-red-700">
                        <Icon
                          aria-hidden="true"
                          className="h-6 w-6 text-white"
                        />
                      </div>
                      {feature.name}
                    </dt>
                    <dd className="mt-2 text-base leading-7 text-gray-600">
                      {feature.description}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      </div>

      {/* Sponsors */}
      <div className="bg-white py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto grid max-w-lg grid-cols-4 items-center gap-x-8 gap-y-12 sm:max-w-xl sm:grid-cols-6 sm:gap-x-10 sm:gap-y-14 lg:mx-0 lg:max-w-none lg:grid-cols-5">
            <img alt="" />
            <a href="https://www.airbus.com/en" target="_blank" rel="noreferrer">
              <img
                alt="Airbus"
                src="https://ukseds.org/ignition/wp-content/uploads/2022/10/AIRBUS_Blue-1024x379.png"
                width={158}
                height={48}
                className="col-span-2 max-h-12 w-full object-contain lg:col-span-1"
              />
            </a>
            <img alt="" />
            <a href="https://skyrora.com/">
              <img
                alt="Skyrora"
                src="https://ukseds.org/ignition/wp-content/uploads/2022/10/2eab0dd7-d62d-4713-af37-2397934fbd47.png"
                width={158}
                height={48}
                className="col-span-2 max-h-12 w-full object-contain lg:col-span-1"
              />
            </a>
            <img alt="" />
          </div>
          <div className="mt-16 flex justify-center">
            <p className="relative rounded-full bg-gray-50 px-4 py-1.5 text-sm/6 text-gray-600 ring-1 ring-inset ring-gray-900/5">
              <span className="hidden md:inline">
                Sponsoring the community helps support members and projects
                while gaining valuable exposure.
              </span>
              <a href="#" className="font-semibold text-red-600">
                <span aria-hidden="true" className="absolute inset-0" /> Become
                a Sponsor <span aria-hidden="true">&rarr;</span>
              </a>
            </p>
          </div>
        </div>
      </div>

      {/* Plans */}
      <div className="bg-white py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <h2 className="text-base font-semibold leading-7 text-red-600">
              Membership Plans
            </h2>
            <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
              Choose the Plan That Fits Your Space Journey
            </p>
          </div>
          <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-8 text-gray-600">
            Our membership plans are designed to provide you with the resources,
            opportunities, and support you need. Whether you&apos;re a member,
            alumni, or part of a local branch, there&apos;s a plan to help you
            grow and connect.
          </p>
          <div className="isolate mx-auto mt-10 grid max-w-md grid-cols-1 gap-8 lg:mx-0 lg:max-w-none lg:grid-cols-3">
            {tiers.map((tier) => (
              <div
                key={tier.id}
                className={classNames(
                  tier.featured ? "bg-gray-900 ring-gray-900" : "ring-gray-200",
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
                  href={`/register?plan=${tier.name.toLowerCase()}`}
                  aria-describedby={tier.id}
                  className={classNames(
                    tier.featured
                      ? "bg-white/10 text-white hover:bg-white/20 focus-visible:outline-white"
                      : "bg-red-600 text-white shadow-sm hover:bg-red-500 focus-visible:outline-red-600",
                    "mt-6 block rounded-md px-3 py-2 text-center text-sm font-semibold leading-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  )}
                >
                  {tier.cta}
                </a>
                <ul
                  role="list"
                  className={classNames(
                    tier.featured ? "text-gray-300" : "text-gray-600",
                    "mt-8 space-y-3 text-sm leading-6 xl:mt-10"
                  )}
                >
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex gap-x-3">
                      <CheckIcon
                        aria-hidden="true"
                        className={classNames(
                          tier.featured ? "text-white" : "text-red-600",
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

      {/* Recent Activity */}
      <div className="bg-white py-24 sm:py-32">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-base font-semibold leading-7 text-red-600">
            Events & Activities
          </h2>
          <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Engage, Learn, and Explore
          </p>
        </div>
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 mt-10">
          <ul
            role="list"
            className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:gap-x-8"
          >
            {activities.map((activity) => (
              <a key={activity.source} href={activity.link}>
                <li className="relative">
                  <div className="group aspect-h-7 aspect-w-10 block w-full overflow-hidden rounded-lg bg-gray-100 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 focus-within:ring-offset-gray-100">
                    <img
                      alt={activity.alt}
                      src={activity.source}
                      className="pointer-events-none object-cover group-hover:opacity-75"
                    />
                  </div>
                </li>
              </a>
            ))}
          </ul>
        </div>
      </div>

      {/* News */}
      <div className="bg-white py-24 sm:py-32">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Latest News
          </p>
        </div>
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 mt-10">
          <ul
            role="list"
            className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:gap-x-8"
          >
            {activities.map((activity) => (
              <a key={activity.source} href={activity.link}>
                <li className="relative">
                  <div className="group aspect-h-7 aspect-w-10 block w-full overflow-hidden rounded-lg bg-gray-100 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 focus-within:ring-offset-gray-100">
                    <img
                      alt={activity.alt}
                      src={activity.source}
                      className="pointer-events-none object-cover group-hover:opacity-75"
                    />
                  </div>
                </li>
              </a>
            ))}
          </ul>
        </div>
        <div className="mt-10 flex items-center justify-center gap-x-6">
          <a
            href="#"
            className="relative z-10 rounded-md bg-red-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800"
          >
            Learn more
          </a>
          <a
            href="#"
            className="relative z-10 rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-black shadow-sm hover:bg-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-300"
          >
            Follow us on [social] <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>

      {/* FAQ */}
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
                      <span className="text-base font-semibold leading-7">
                        {faq.question}
                      </span>
                      <span className="ml-6 flex h-7 items-center">
                        <PlusSmallIcon
                          aria-hidden="true"
                          className="h-6 w-6 group-data-[open]:hidden"
                        />
                        <MinusSmallIcon
                          aria-hidden="true"
                          className="h-6 w-6 [.group:not([data-open])_&]:hidden"
                        />
                      </span>
                    </DisclosureButton>
                  </dt>
                  <DisclosurePanel as="dd" className="mt-2 pr-12">
                    <p
                      className="text-base leading-7 text-gray-600"
                      dangerouslySetInnerHTML={{ __html: faq.answer }}
                    />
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
