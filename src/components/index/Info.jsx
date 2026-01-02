import React from 'react';

const content = [
  {
    title: "Get Your UKSEDS Merch and Make a Difference",
    description: "Explore our collection of UKSEDS merchandise, where every purchase directly supports student-led space projects, educational events, and the next generation of space enthusiasts. From t-shirts and hoodies to accessories, show your passion for space while making a real impact."
  },
];

export default function Info() {
  return (
    <div className="bg-gray-900 px-6 py-24 sm:py-32 lg:px-8">
      {content.map((item, index) => (
        <div key={index} className="mx-auto max-w-2xl text-center">
          <h2 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
            {item.title}
          </h2>
          <p className="mt-6 text-lg leading-8 text-gray-300">
            {item.description}
          </p>
        </div>
      ))}
      <div className="mx-auto max-w-2xl text-center mt-6">
        <a href="/shop"
          className="relative z-10 rounded-md bg-red-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800">
          Go Shop
        </a>
      </div>
    </div>
  );
}