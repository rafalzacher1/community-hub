import React from 'react';

const activities = [
  {
    source:
      "https://images.unsplash.com/photo-1582053433976-25c00369fc93?ixid=MXwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHw%3D&ixlib=rb-1.2.1&auto=format&fit=crop&w=512&q=80",
    alt: "",
    link: "#",
  },
  // More activities...
]

export default function Example() {
  return (
    <div className="bg-white py-24 sm:py-32">
      <div class="mx-auto max-w-4xl text-center">
        {/* <h2 class="text-base font-semibold leading-7 text-red-600">Latest News</h2> */}
        <p class="mt-2 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">Latest News</p>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 mt-10">
        <ul role="list" className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:gap-x-8">
          {activities.map((activity) => (
            <a href={activity.link}>
              <li key={activity.source} className="relative">
                <div className="group aspect-h-7 aspect-w-10 block w-full overflow-hidden rounded-lg bg-gray-100 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 focus-within:ring-offset-gray-100">
                  <img alt="" src={activity.source} className="pointer-events-none object-cover group-hover:opacity-75" />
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
          className="relative z-10 rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-black shadow-sm hover:bg-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-300">
          Follow us on [social] <span aria-hidden="true">→</span>
        </a>
      </div>
    </div>
  )
}
