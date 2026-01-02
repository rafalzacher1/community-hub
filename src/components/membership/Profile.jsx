import React, { useState, useEffect } from 'react';

import {
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from '@headlessui/react'

import {
  EllipsisVerticalIcon
} from '@heroicons/react/20/solid'

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

export default function Example() {
  const [userId, setUserId] = useState('');
  const [page, setPage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.pageData) {
      const userId = window.pageData.user_id || '';
      setUserId(userId);
      console.log('User ID:', userId);
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      console.log("No userId provided");
      return;
    }
    console.log("userId:", userId); // Log to confirm userId is set

    async function fetchPageData() {
      try {
        const response = await fetch(`/api/profile/${userId}`);
        if (!response.ok) {
          throw new Error('Page not found');
        }
        const data = await response.json();

        const formattedProfileInfo = [
          { label: 'Full name', value: `${data.firstName} ${data.lastName}` },
          { label: 'Email address', value: data.email },
          { label: 'Membership', value: data.membership },
          { label: 'Full Name', value: `${data.firstName} ${data.lastName}` },
          { label: 'Email Address', value: data.email },
          { label: 'Membership', value: data.membership },
          { label: 'City', value: data.city },
          { label: 'Date of Birth', value: data.dob },
          { label: 'Website', value: data.website },
          { label: 'Facebook', value: data.facebook },
          { label: 'Twitter', value: data.twitterX },
          { label: 'Instagram', value: data.instagram },
          { label: 'LinkedIn', value: data.linkedin },
          { label: 'About', value: data.about },
          { label: 'Country', value: data.country },
          { label: 'Student Email', value: data.studentEmail }
        ];

        setPage(formattedProfileInfo);

        console.log("Fetched data:", data); // Log data to confirm
      } catch (err) {
        console.error("Error fetching page:", err.message);
        setError(err.message);
      }
    }

    fetchPageData();
  }, [userId]);

  const handleGoBack = () => {
    // Go back to the previous page in the history stack
    window.history.back();
  };

  if (error) {
    return <div>Error: {error}</div>;
  }

  return (
    <main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
      <div className="mx-auto max-w-2xl space-y-16 sm:space-y-20 lg:mx-0 lg:max-w-none">
        <div>
          <h2 className="text-base font-semibold leading-7 text-gray-900">Member ID: {userId}</h2>
          <p className="mt-1 text-sm leading-6 text-gray-500">
            Here is all the info from specific user.
          </p>

          <div className="mx-auto max-w-7xl">
            <div className="mx-auto flex max-w-2xl items-center gap-x-8 lg:mx-0 lg:max-w-none">
              {/* Removed the input section */}

              <div className="ml-auto flex items-center gap-x-4 sm:gap-x-6">
                <div>
                  <button
                    onClick={handleGoBack}
                    type="button"
                    className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                    Cancel
                  </button>
                </div>

                <button
                  onClick
                  className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Save
                </button>

                <Menu as="div" className="relative sm:hidden">
                  <MenuButton className="-m-3 block p-3">
                    <span className="sr-only">More</span>
                    <EllipsisVerticalIcon aria-hidden="true" className="h-5 w-5 text-gray-500" />
                  </MenuButton>

                  <MenuItems
                    transition
                    className="absolute right-0 z-10 mt-0.5 w-32 origin-top-right rounded-md bg-white py-2 shadow-lg ring-1 ring-gray-900/5 transition focus:outline-none data-[closed]:scale-95 data-[closed]:transform data-[closed]:opacity-0 data-[enter]:duration-100 data-[leave]:duration-75 data-[enter]:ease-out data-[leave]:ease-in"
                  >
                    <MenuItem>
                      <button
                        onClick={handleGoBack}
                        type="button"
                        className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </MenuItem>
                  </MenuItems>
                </Menu>
              </div>
            </div>
          </div>

          <dl className="mt-6 space-y-6 divide-y divide-gray-100 border-t border-gray-200 text-sm leading-6">
            {page ? (
              <dl>
                {page.map((info) => (
                  <div key={info.label} className="pt-6 sm:flex">
                    <dt className="font-medium text-gray-900 sm:w-64 sm:flex-none sm:pr-6">{info.label}</dt>
                    <dd className="mt-1 flex justify-between gap-x-6 sm:mt-0 sm:flex-auto">
                      <div className="text-gray-900">{info.value}</div>
                      <button type="button" className="font-semibold text-indigo-600 hover:text-indigo-500">
                        Update
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>Loading...</p>
            )}
          </dl>
        </div>
      </div>
    </main>
  )
}
