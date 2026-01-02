import React, { useState, lazy, Suspense } from 'react';
import { EnvelopeIcon } from '@heroicons/react/20/solid';
import { Menu, MenuButton, MenuItems, MenuItem } from '@headlessui/react';
import { EllipsisVerticalIcon } from '@heroicons/react/20/solid';

import Hub from '../../templates/hub';

const pages = [
  {
    name: 'Jane Cooper',
    email: 'janecooper@example.com',
    telephone: '+1-202-555-0170',
    imageUrl:
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=4&w=256&h=256&q=60',
  },
  // More pages...
];

export default function Example() {
  const [selectedPage, setSelectedPage] = useState(null);  // State to track selected user
  const [showForm, setShowForm] = useState(false);  // State to track whether to show form or list

  const handleUseClick = (page) => {
    setSelectedPage(page);  // Set the selected page
    setShowForm(true);       // Show the form view
  };

  const handleGoBack = () => {
    setShowForm(false);  // Hide the form and show the list again
  };

  return (
    <div className="bg-white">
      {!showForm ? (
        <ul role="list" className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {pages.map((page) => (
            <li
              key={page.email}
              className="col-span-1 flex flex-col divide-y divide-gray-200 bg-white text-center shadow"
            >
              <div className="flex flex-1 flex-col p-8">
                <img alt="" src={page.imageUrl} className="mx-auto shrink-0" />
                <h3 className="mt-6 text-sm font-medium text-gray-900">{page.name}</h3>
              </div>
              <div>
                <div className="-mt-px flex divide-x divide-gray-200">
                  <div className="flex w-0 flex-1">
                    <button
                      onClick={() => handleUseClick(page)}  // Handle the "Use" button click
                      className="relative -mr-px inline-flex w-0 flex-1 items-center justify-center gap-x-3 rounded-bl-lg border border-transparent py-4 text-sm font-semibold text-gray-900"
                    >
                      <EnvelopeIcon aria-hidden="true" className="h-5 w-5 text-gray-400" />
                      Use
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-x-8 lg:mx-0 lg:max-w-none">

              <div className="flex items-center gap-x-4 sm:gap-x-6">
                <button onClick={handleGoBack} type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                  Go back
                </button>
              </div>
            </div>
          </div>
          <div>
            <Hub />
          </div>
        </div>
      )}
    </div>
  );
}
