import React from 'react';

export default function Example() {
  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto grid max-w-lg grid-cols-4 items-center gap-x-8 gap-y-12 sm:max-w-xl sm:grid-cols-6 sm:gap-x-10 sm:gap-y-14 lg:mx-0 lg:max-w-none lg:grid-cols-5">
          <img />
          <a href="https://www.airbus.com/en" target="_blank">
            <img
              alt="Airbus"
              src="https://ukseds.org/ignition/wp-content/uploads/2022/10/AIRBUS_Blue-1024x379.png"
              width={158}
              height={48}
              className="col-span-2 max-h-12 w-full object-contain lg:col-span-1"
            />
          </a>
          <img />
          <a href="https://skyrora.com/">
            <img
              alt="Skyrora"
              src="https://ukseds.org/ignition/wp-content/uploads/2022/10/2eab0dd7-d62d-4713-af37-2397934fbd47.png"
              width={158}
              height={48}
              className="col-span-2 max-h-12 w-full object-contain lg:col-span-1"
            />
          </a>
          <img />
        </div>
        <div className="mt-16 flex justify-center">
          <p className="relative rounded-full bg-gray-50 px-4 py-1.5 text-sm/6 text-gray-600 ring-1 ring-inset ring-gray-900/5">
            <span className="hidden md:inline">Sponsoring UKSEDS helps support the next generation of space innovators while gaining valuable exposure.</span>
            <a href="#" className="font-semibold text-red-600">
              <span aria-hidden="true" className="absolute inset-0" /> Become a Sponsor{' '}
              <span aria-hidden="true">&rarr;</span>
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
