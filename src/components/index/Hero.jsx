import React, { useState } from 'react';

const content = [
  {
    type: "announcement",
    text: "Announcing our next round of funding.",
    link: {
      href: "#",
      text: "Read more",
    },
  },
  {
    type: 'header',
    title: "The UK's Student Space Charity",
  },
  {
    type: 'cta',
    primary: {
      href: '/membership',
      text: 'Get started',
      className: 'relative z-10 rounded-md bg-red-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800',
    },
    secondary: {
      href: '/about',
      text: 'Learn more',
      className: "relative z-10 rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-black shadow-sm hover:bg-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-300"
    },
  },
];

export default function Hero() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="bg-white">
      <div className="relative isolate px-6 pt-14 lg:px-8 bg-cover bg-center h-screen"
        style={{
          backgroundImage: "url('https://ukseds.org/ignition/wp-content/uploads/2021/08/ezgif-1-f88679c525c4.gif')",
        }}
      >
        {/* Overlay for opacity */}
        <div className="absolute inset-0 bg-black opacity-50"></div>

        <div className="mx-auto max-w-2xl py-32 sm:py-48 lg:py-56">
          {content.map((item, index) => {
            if (item.type === 'announcement') {
              return (
                <div key={index} className="hidden sm:mb-8 sm:flex sm:justify-center">
                  <div className="relative rounded-full px-3 py-1 text-sm leading-6 bg-white text-black hover:bg-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-200">
                    {item.text}{' '}
                    <a href={item.link.href} className="font-semibold text-red-600">
                      <span aria-hidden="true" className="absolute inset-0" />
                      {item.link.text} <span aria-hidden="true">&rarr;</span>
                    </a>
                  </div>
                </div>
              );
            } else if (item.type === 'header') {
              return (
                <div key={index} className="relative z-10 text-white text-4xl font-bold text-center">
                  <h1 className="text-5xl font-bold tracking-tight sm:text-8xl">
                    {item.title}
                  </h1>
                </div>
              );
            } else if (item.type === 'cta') {
              return (
                <div key={index} className="mt-10 flex items-center justify-center gap-x-6">
                  <a
                    href={item.primary.href}
                    className={item.primary.className}
                  >
                    {item.primary.text}
                  </a>
                  <a
                    href={item.secondary.href}
                    className={item.secondary.className}>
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
                'polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)',
            }}
            className="relative left-[calc(50%+3rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 bg-gradient-to-tr from-[#ff80b5] to-[#9089fc] opacity-30 sm:left-[calc(50%+36rem)] sm:w-[72.1875rem]"
          />
        </div>
      </div>
    </div>
  );
}