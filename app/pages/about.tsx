import type { Route } from "./+types/about";
import { siteConfig } from "../config/site";

export function meta() {
  return [{ title: `About — ${siteConfig.name}` }, { name: "description", content: siteConfig.about.intro }];
}

export default function AboutPage(_props: Route.ComponentProps) {
  const { about, name } = siteConfig;

  return (
    <div className="bg-white">
      <div className="isolate px-6 py-24 sm:py-32 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">{about.headline}</h1>
          <p className="mt-6 text-lg leading-8 text-gray-600">{about.intro}</p>
        </div>

        <dl className="mx-auto mt-16 grid max-w-3xl gap-8 sm:grid-cols-2">
          {about.stats.map((stat) => (
            <div key={stat.value} className="rounded-lg border border-gray-200 p-6">
              <dt className="text-sm font-semibold text-indigo-600">{stat.value}</dt>
              <dd className="mt-2 text-base text-gray-700">{stat.label}</dd>
            </div>
          ))}
        </dl>

        <section className="mx-auto mt-20 max-w-5xl">
          <h2 className="text-center text-2xl font-semibold text-gray-900">Team (demo)</h2>
          <ul
            role="list"
            className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-8 sm:grid-cols-2 lg:mx-0 lg:max-w-none lg:grid-cols-2"
          >
            {about.team.map((person) => (
              <li key={person.name} className="rounded-xl border border-gray-200 p-6 text-center">
                <img
                  alt={person.name}
                  src={person.imageUrl}
                  className="mx-auto h-24 w-24 rounded-full object-cover"
                />
                <h3 className="mt-4 text-base font-semibold text-gray-900">{person.name}</h3>
                <p className="text-sm text-gray-600">{person.role}</p>
              </li>
            ))}
          </ul>
        </section>

        <p className="mx-auto mt-16 max-w-2xl text-center text-sm text-gray-500">
          Customize {name} in <code className="text-gray-700">app/config/site.ts</code>.
        </p>
      </div>
    </div>
  );
}