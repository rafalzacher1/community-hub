import React, { useState, useEffect } from 'react';
import Loading from "../../../components/Loading";
import {
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from '@headlessui/react';
import { EllipsisVerticalIcon } from '@heroicons/react/20/solid';

declare global {
  interface Window {
    pageData?: {
      user_id?: string;
    };
  }
}

type ProfileInfoRow = {
  label: string;
  value: string;
};

type ProfileApiData = {
  firstName?: string;
  lastName?: string;
  email?: string;
  membership?: string;
  phone?: string | null;
  bio?: string | null;
  customFields?: { label: string; value: string }[];
  profileExtra?: Record<string, unknown>;
};

export default function Profile() {
  const [userId, setUserId] = useState('');
  const [page, setPage] = useState<ProfileInfoRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.pageData) {
      const id = window.pageData.user_id || '';
      setUserId(id);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    async function fetchPageData() {
      try {
        const response = await fetch(`/api/profile/${userId}`);
        if (!response.ok) throw new Error('Page not found');
        const data = (await response.json()) as ProfileApiData;
        const formattedProfileInfo: ProfileInfoRow[] = [
          { label: "Full name", value: `${data.firstName ?? ""} ${data.lastName ?? ""}`.trim() || "—" },
          { label: "Email address", value: data.email ?? "—" },
          { label: "Membership", value: data.membership ?? "—" },
        ];
        const extra =
          data.profileExtra && typeof data.profileExtra === "object" && !Array.isArray(data.profileExtra)
            ? data.profileExtra
            : {};
        // Legacy DB columns and profileExtra custom fields return in M5; show core fields only.
        void extra;
        setPage(formattedProfileInfo);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      }
    }
    fetchPageData();
  }, [userId]);

  const handleGoBack = () => {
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
              <div className="ml-auto flex items-center gap-x-4 sm:gap-x-6">
                <button
                  onClick={handleGoBack}
                  type="button"
                  className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block"
                >
                  Cancel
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
              page.map((info) => (
                <div key={info.label} className="pt-6 sm:flex">
                  <dt className="font-medium text-gray-900 sm:w-64 sm:flex-none sm:pr-6">{info.label}</dt>
                  <dd className="mt-1 flex justify-between gap-x-6 sm:mt-0 sm:flex-auto">
                    <div className="text-gray-900">{info.value}</div>
                    <button type="button" className="font-semibold text-indigo-600 hover:text-indigo-500">
                      Update
                    </button>
                  </dd>
                </div>
              ))
            ) : (
              <Loading />
            )}
          </dl>
        </div>
      </div>
    </main>
  );
}