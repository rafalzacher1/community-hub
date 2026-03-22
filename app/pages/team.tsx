import {
  AcademicCapIcon,
  CheckCircleIcon,
  HandRaisedIcon,
  RocketLaunchIcon,
  SparklesIcon,
  SunIcon,
  UserGroupIcon,
} from "@heroicons/react/20/solid";
import type { Route } from "./+types/team";

const stats = [
  { label: "Projects", value: "300+" },
  { label: "Events", value: "50+" },
  { label: "Members", value: "1000+" },
  { label: "Volunteers", value: "75+" },
];

const values = [
  {
    name: "Be world-class.",
    description:
      "Strive for excellence in everything we do. We believe in delivering high-quality results and pushing the boundaries of what's possible in space exploration.",
    icon: RocketLaunchIcon,
  },
  {
    name: "Take responsibility.",
    description:
      "We take ownership of our actions and commitments. Each member is empowered to contribute and lead, knowing their work makes a difference.",
    icon: HandRaisedIcon,
  },
  {
    name: "Be supportive.",
    description:
      "We foster a culture of support and respect, helping each other grow and succeed. Collaboration and mentorship are key to our community.",
    icon: UserGroupIcon,
  },
  {
    name: "Always learning.",
    description:
      "We are committed to continuous learning, staying curious, and adapting to new challenges. We embrace opportunities for personal and professional development.",
    icon: AcademicCapIcon,
  },
  {
    name: "Share everything you know.",
    description:
      "Knowledge is meant to be shared. We believe in open communication and sharing resources to help others learn, grow, and succeed in the space sector.",
    icon: SparklesIcon,
  },
  {
    name: "Enjoy downtime.",
    description:
      "We understand the importance of balance. Taking time to rest and recharge allows us to be more effective, creative, and focused in our work.",
    icon: SunIcon,
  },
];

const team = [
  {
    name: "[Team name]",
    role: "[number of staff]",
    imageUrl:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=8&w=1024&h=1024&q=80",
  },
];

const benefits = [
  "Shape Space Innovation",
  "Network with Experts",
  "Gain Hands-On Experience",
  "Collaborate on Projects",
  "Attend Exclusive Events",
  "Be Part of a Movement",
];

export function meta() {
  return [{ title: "Team" }];
}

export default function TeamPage(_props: Route.ComponentProps) {
  return (
    <div className="bg-white">
      <main className="relative isolate">
        {/* Background */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-4 -z-10 flex transform-gpu justify-center overflow-hidden blur-3xl"
        >
          <div
            style={{
              clipPath:
                "polygon(73.6% 51.7%, 91.7% 11.8%, 100% 46.4%, 97.4% 82.2%, 92.5% 84.9%, 75.7% 64%, 55.3% 47.5%, 46.5% 49.4%, 45% 62.9%, 50.3% 87.2%, 21.3% 64.1%, 0.1% 100%, 5.4% 51.1%, 21.4% 63.9%, 58.9% 0.2%, 73.6% 51.7%)",
            }}
            className="aspect-[1108/632] w-[69.25rem] flex-none bg-gradient-to-r from-[#80caff] to-[#4f46e5] opacity-25"
          />
        </div>

        {/* Header section */}
        <div className="px-6 pt-14 lg:px-8">
          <div className="mx-auto max-w-2xl pt-24 text-center sm:pt-40">
            <h2 className="text-4xl font-bold tracking-tight text-black sm:text-6xl">
              We love creators
            </h2>
            <p className="mt-6 text-lg leading-8 text-black">
              Behind Every Mission is a Dedicated Team of Innovators
            </p>
          </div>
        </div>

        {/* Content section */}
        <div className="mx-auto mt-20 max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-none">
            <div className="grid max-w-xl grid-cols-1 gap-8 text-base leading-7 text-black lg:max-w-none lg:grid-cols-2">
              <div>
                <p>
                  Volunteering gives you the chance to contribute to exciting space projects,
                  organize events, and shape the future of space exploration. Your work directly
                  supports students and space enthusiasts across the UK, helping create opportunities
                  that inspire the next generation of space pioneers.
                </p>
                <p className="mt-8">
                  Volunteering allows you to develop valuable skills in project management, event
                  coordination, marketing, and more. Whether you're organizing a national conference
                  or supporting a hands-on space project, the experience you gain is invaluable for
                  your future career in the space sector.
                </p>
              </div>
              <div>
                <p>
                  Join a community of passionate individuals who share your enthusiasm for space
                  exploration. As a volunteer, you'll work alongside professionals, students, and
                  other volunteers, fostering teamwork, collaboration, and networking opportunities
                  that can enhance both your personal and professional growth.
                </p>
                <p className="mt-8">
                  Volunteering is more than just gaining experience—it's about building relationships
                  that can last a lifetime. You'll meet like-minded people who are as passionate
                  about space as you are, and who can offer support, guidance, and inspiration
                  throughout your career.
                </p>
              </div>
            </div>
            <dl className="mt-16 grid grid-cols-1 gap-x-8 gap-y-12 sm:mt-20 sm:grid-cols-2 sm:gap-y-16 lg:mt-28 lg:grid-cols-4">
              {stats.map((stat, statIdx) => (
                <div
                  key={statIdx}
                  className="flex flex-col-reverse gap-y-3 border-l border-white/20 pl-6"
                >
                  <dt className="text-base leading-7 text-black">{stat.label}</dt>
                  <dd className="text-3xl font-semibold tracking-tight text-black">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Image section */}
        <div className="mt-32 sm:mt-40 xl:mx-auto xl:max-w-7xl xl:px-8">
          <img
            alt=""
            src="https://images.unsplash.com/photo-1521737852567-6949f3f9f2b5?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=2894&q=80"
            className="aspect-[9/4] w-full object-cover xl:rounded-3xl"
          />
        </div>

        {/* Values section */}
        <div className="mx-auto mt-32 max-w-7xl px-6 sm:mt-40 lg:px-8">
          <div className="mx-auto max-w-2xl lg:mx-0">
            <h2 className="text-3xl font-bold tracking-tight text-black sm:text-4xl">
              Our values
            </h2>
            <p className="mt-6 text-lg leading-8 text-black">
              Our values guide everything we do. They inspire us to work collaboratively, take
              responsibility, and continuously improve. These values help shape our culture and
              empower our members to make a lasting impact in the space industry.
            </p>
          </div>
          <dl className="mx-auto mt-16 grid max-w-2xl grid-cols-1 gap-8 text-base leading-7 text-black sm:grid-cols-2 lg:mx-0 lg:max-w-none lg:gap-x-16">
            {values.map((value) => {
              const Icon = value.icon;
              return (
                <div key={value.name} className="relative pl-9">
                  <dt className="inline font-semibold text-black">
                    <Icon
                      aria-hidden="true"
                      className="absolute left-1 top-1 h-5 w-5 text-indigo-500"
                    />
                    {value.name}
                  </dt>{" "}
                  <dd className="inline">{value.description}</dd>
                </div>
              );
            })}
          </dl>
        </div>

        {/* Team section */}
        <div className="mx-auto mt-32 max-w-7xl px-6 sm:mt-40 lg:px-8">
          <div className="mx-auto max-w-2xl lg:mx-0">
            <h2 className="text-3xl font-bold tracking-tight text-black sm:text-4xl">
              Our team
            </h2>
            <p className="mt-6 text-lg leading-8 text-black">
              The community is powered by dedicated teams of volunteers, each playing a vital role
              in advancing our mission. From organizing events to managing projects, our teams
              collaborate to ensure that we continue to provide meaningful opportunities for
              students in the space sector. Together, we make space exploration accessible,
              inspiring, and impactful for everyone involved.
            </p>
          </div>
          <ul
            role="list"
            className="mx-auto mt-20 grid max-w-2xl grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:mx-0 lg:max-w-none lg:grid-cols-3 xl:grid-cols-4"
          >
            {team.map((person) => (
              <li key={person.name}>
                <img
                  alt=""
                  src={person.imageUrl}
                  className="aspect-[14/13] w-full rounded-2xl object-cover"
                />
                <h3 className="mt-6 text-lg font-semibold leading-8 tracking-tight text-black">
                  {person.name}
                </h3>
                <p className="text-base leading-7 text-black">{person.role}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* CTA section */}
        <div className="relative isolate -z-10 mt-32 sm:mt-40">
          <div className="mx-auto max-w-7xl sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-2xl flex-col gap-16 bg-white/5 px-6 py-16 ring-1 ring-white/10 sm:rounded-3xl sm:p-8 lg:mx-0 lg:max-w-none lg:flex-row lg:items-center lg:py-20 xl:gap-x-20 xl:px-20">
              <img
                alt=""
                src="https://images.unsplash.com/photo-1519338381761-c7523edc1f46?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=800&q=80"
                className="h-96 w-full flex-none rounded-2xl object-cover shadow-xl lg:aspect-square lg:h-auto lg:max-w-sm"
              />
              <div className="w-full flex-auto">
                <h2 className="text-3xl font-bold tracking-tight text-black sm:text-4xl">
                  Join our team
                </h2>
                <p className="mt-6 text-lg leading-8 text-black">
                  At UKSEDS, we're always looking for passionate individuals to join our community.
                  Whether you're a student, a space enthusiast, or a professional, we welcome you to
                  be part of our mission to inspire the next generation of space leaders.
                </p>
                <ul
                  role="list"
                  className="mt-10 grid grid-cols-1 gap-x-8 gap-y-3 text-base leading-7 text-black sm:grid-cols-2"
                >
                  {benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-x-3">
                      <CheckCircleIcon aria-hidden="true" className="h-7 w-5 flex-none" />
                      {benefit}
                    </li>
                  ))}
                </ul>
                <div className="mt-10 flex">
                  <a href="#" className="text-sm font-semibold leading-6 text-red-400">
                    See our job postings <span aria-hidden="true">&rarr;</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 -top-16 -z-10 flex transform-gpu justify-center overflow-hidden blur-3xl"
          >
            <div
              style={{
                clipPath:
                  "polygon(73.6% 51.7%, 91.7% 11.8%, 100% 46.4%, 97.4% 82.2%, 92.5% 84.9%, 75.7% 64%, 55.3% 47.5%, 46.5% 49.4%, 45% 62.9%, 50.3% 87.2%, 21.3% 64.1%, 0.1% 100%, 5.4% 51.1%, 21.4% 63.9%, 58.9% 0.2%, 73.6% 51.7%)",
              }}
              className="aspect-[1318/752] w-[82.375rem] flex-none bg-gradient-to-r from-[#80caff] to-[#4f46e5] opacity-25"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
