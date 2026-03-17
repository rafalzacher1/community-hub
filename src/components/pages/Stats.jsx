import React, { useEffect, useState, Suspense, lazy } from 'react';
import { Switch } from '@headlessui/react'

// const Template = lazy(() => import('./Templates'));

import {
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from '@headlessui/react'

import {
  CalendarDaysIcon,
  EllipsisVerticalIcon,
  UserCircleIcon,
  XMarkIcon as XMarkIconMini,
} from '@heroicons/react/20/solid'

import { CheckCircleIcon } from '@heroicons/react/24/solid'

const activity = [
  { id: 1, type: 'created', person: { name: 'Chelsea Hagon' }, date: '7d ago', dateTime: '2023-01-23T10:32' },
  { id: 2, type: 'edited', person: { name: 'Chelsea Hagon' }, date: '6d ago', dateTime: '2023-01-23T11:03' },
  { id: 3, type: 'sent', person: { name: 'Chelsea Hagon' }, date: '6d ago', dateTime: '2023-01-23T11:24' },
  {
    id: 4,
    type: 'commented',
    person: {
      name: 'Chelsea Hagon',
      imageUrl:
        'https://images.unsplash.com/photo-1550525811-e5869dd03032?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80',
    },
    comment: 'Called client, they reassured me the invoice would be paid by the 25th.',
    date: '3d ago',
    dateTime: '2023-01-23T15:56',
  },
  { id: 5, type: 'viewed', person: { name: 'Alex Curren' }, date: '2d ago', dateTime: '2023-01-24T09:12' },
  { id: 6, type: 'paid', person: { name: 'Alex Curren' }, date: '1d ago', dateTime: '2023-01-24T09:20' },
]

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

export default function Example() {
  const [slug, setSlug] = useState('');
  const [enabled, setEnabled] = useState(false)
  const [page, setPage] = useState(null);
  const [error, setError] = useState(null);

  // New Values
  const [pageContent, setPageContent] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newTitle, setNewTitle] = useState('');

  const [template, setTemplate] = useState(false);

  const [edit, setEdit] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.pageData) {
      const initialSlug = window.pageData.slug || '';
      setSlug(initialSlug);
    }
  }, []);

  useEffect(() => {
    // Fetch the page data based on the slug only if it is defined and not 'new'
    async function fetchPageData() {
      if (!slug || slug === 'new') return; // Skip fetching if slug is 'new'

      try {
        const response = await fetch(`/api/pages/${slug}`);
        if (!response.ok) {
          throw new Error('Page not found');
        }
        const data = await response.json();
        setPage(data);
      } catch (err) {
        setError(err.message);
      }
    }

    fetchPageData();
  }, [slug]);

  useEffect(() => {
    if (page) {
      setNewSlug(page.slug);
      setNewTitle(page.title);
    }
  }, [page]); // Update when the page changes

  const handleSlugChange = (event) => {
    setNewSlug(event.target.value);
  };

  const handleTitleChange = (event) => {
    setNewTitle(event.target.value);
  };

  const handleNewPage = async () => {
    try {
      const method = slug === 'new' ? 'POST' : 'PUT';
      const endpoint = slug === 'new' ? '/api/pages/' : `/api/pages/${newSlug}`;

      const response = await fetch(endpoint, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: newTitle,
          slug: newSlug,
          content: pageContent, // Include content here
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save the page');
      }

      const result = await response.json();
      alert(result.message);

      setNewSlug(newSlug);
      window.location.href = `/dashboard/page/edit/${newSlug}`;
    } catch (err) {
      setError(err.message);
    }
  };


  const handleTemplate = () => {
    setTemplate(true);
  }

  const handleStats = () => {
    setTemplate(false);
  }

  const handleEdit = () => {
    setEdit(true);
  }

  const handleSave = () => {
    setEdit(false);
  }

  const handleGoBack = () => {
    // Go back to the previous page in the history stack
    window.history.back();
  };

  const handleDataFromChild = (data) => {
    setPageContent(data);
  };

  useEffect(() => {
  }, [pageContent]);

  if (error) {
    return <div>Error: {error}</div>;
  }

  // Render for new page creation
  const isNewPage = slug === 'new';

  return (
    <main>
      <header className="relative isolate pt-16">
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute left-16 top-full -mt-16 transform-gpu opacity-50 blur-3xl xl:left-1/2 xl:-ml-80">
            <div
              style={{
                clipPath:
                  'polygon(100% 38.5%, 82.6% 100%, 60.2% 37.7%, 52.4% 32.1%, 47.5% 41.8%, 45.2% 65.6%, 27.5% 23.4%, 0.1% 35.3%, 17.9% 0%, 27.7% 23.4%, 76.2% 2.5%, 74.2% 56%, 100% 38.5%)',
              }}
              className="aspect-[1154/678] w-[72.125rem] bg-gradient-to-br from-[#FF80B5] to-[#9089FC]"
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-px " />
        </div>

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-x-8 lg:mx-0 lg:max-w-none">
            <div className="flex items-center gap-x-6">
              <h1>
                <div className="text-sm leading-6 text-gray-500">
                  {isNewPage ? 'Creating New Page' : `ID: ${page?._id}`}
                </div>
                <input
                  type="text"
                  value={newSlug}
                  onChange={handleSlugChange}
                  className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                />
              </h1>
            </div>
            <div className="flex items-center gap-x-4 sm:gap-x-6">
              <button onClick={handleGoBack} type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                Cancel
              </button>

              {template ?
                <button onClick={handleStats} type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                  View Stats
                </button>
                :
                <button onClick={handleTemplate} type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                  View Template
                </button>
              }

              {/* {isNewPage ?
                  ""
                  : */}
              <div>
                {edit ?
                  <button onClick={handleSave} type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                    Save
                  </button>
                  :
                  <button onClick={handleEdit} type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                    Edit
                  </button>
                }
              </div>
              {/* } */}

              <button
                onClick={handleNewPage}
                className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {isNewPage ? 'Create Page' : 'Update Page'}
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
                    {template ?
                      <button onClick={handleStats} type="button" className="block px-3 py-1 text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50">
                        View Stats
                      </button>
                      :
                      <button onClick={handleTemplate} type="button" className="block px-3 py-1 text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50">
                        View Template
                      </button>
                    }
                  </MenuItem>
                  <MenuItem>
                    {/* {isNewPage ?
                  ""
                  : */}
                    <div>
                      {edit ?
                        <button onClick={handleSave} type="button" className="block px-3 py-1 text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50">
                          Save
                        </button>
                        :
                        <button onClick={handleEdit} type="button" className="block px-3 py-1 text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50">
                          Edit
                        </button>
                      }
                    </div>
                    {/* } */}
                  </MenuItem>
                  <MenuItem>
                    <button onClick={handleGoBack} type="button" className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50">
                      Cancel
                    </button>
                  </MenuItem>
                </MenuItems>
              </Menu>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {template ?
          <div>
            <Suspense fallback={<div>Loading...</div>}>
              {/* <Template edit={edit} onDataFromChild={handleDataFromChild} /> */}
            </Suspense>
          </div>
          :
          <div className="mx-auto grid max-w-2xl grid-cols-1 grid-rows-1 items-start gap-x-8 gap-y-8 lg:mx-0 lg:max-w-none lg:grid-cols-3">
            {/* Invoice summary */}
            <div className="lg:col-start-3 lg:row-end-1">
              <h2 className="sr-only">Summary</h2>
              <div className="rounded-lg bg-gray-50 shadow-sm ring-1 ring-gray-900/5 p-6">
                <dl className="flex flex-wrap">

                  {/* <div className="flex-none self-end px-6 pt-4 ml-auto">
                    <dt className="sr-only">Status</dt>
                    <dd className={`rounded-md bg-green-50 px-2 py-1 text-xs font-medium cursor-pointer ring-1 ring-inset ${active ? "text-red-600 ring-red-600/20" : "text-green-600 ring-green-600/20"}`}
                      onClick={handleActive}
                    >
                      {page?.status}
                    </dd>
                  </div> */}
                  <div className="flex-none self-end px-6 pt-4 ml-auto">
                    <Switch
                      checked={enabled}
                      onChange={setEnabled}
                      className="group relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2"
                    >
                      <span className="sr-only">Use setting</span>
                      <span aria-hidden="true" className="pointer-events-none absolute h-full w-full rounded-md bg-white" />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute mx-auto h-4 w-9 rounded-full bg-gray-200 transition-colors duration-200 ease-in-out group-data-[checked]:bg-indigo-600"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 inline-block h-5 w-5 transform rounded-full border border-gray-200 bg-white shadow ring-0 transition-transform duration-200 ease-in-out group-data-[checked]:translate-x-5"
                      />
                    </Switch>
                  </div>


                  <div className="flex-auto">
                    <dt className="text-sm font-semibold leading-6 text-gray-900">Page Title</dt>
                    {/* <dd className="mt-1 text-base font-semibold leading-6 text-gray-900">{page.title}</dd> */}
                    <input
                      id="title"
                      type="text"
                      value={newTitle}
                      onChange={handleTitleChange}
                      className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                    />
                  </div>
                  <div className="mt-6 flex w-full flex-none gap-x-4 border-t border-gray-900/5 pt-6">
                    <dt className="flex-none">
                      <span className="sr-only">Client</span>
                      <UserCircleIcon aria-hidden="true" className="h-6 w-5 text-gray-400" />
                    </dt>
                    <dd className="text-sm font-medium leading-6 text-gray-900">
                      {/* {page.slug} */}
                    </dd>
                  </div>
                  <div className="mt-4 flex w-full flex-none gap-x-4">
                    <dt className="flex-none">
                      <span className="sr-only">Date created</span>
                      <CalendarDaysIcon aria-hidden="true" className="h-6 w-5 text-gray-400" />
                    </dt>
                    <dd className="text-sm leading-6 text-gray-500">
                      <time dateTime="2023-01-31">{page?.slug}</time>
                    </dd>
                    <dd className="text-sm leading-6 text-gray-500">
                      {/* {page.pageInfo.slug} */}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Content */}
            <div className="-mx-4 px-4 py-8 shadow-sm ring-1 ring-gray-900/5 sm:mx-0 sm:rounded-lg sm:px-8 sm:pb-14 lg:col-span-2 lg:row-span-2 lg:row-end-2 xl:px-16 xl:pb-20 xl:pt-16">
              <h2 className="text-base font-semibold leading-6 text-gray-900">Summary Dates</h2>
              <dl className="mt-6 grid grid-cols-1 text-sm leading-6 sm:grid-cols-2">
                <div className="sm:pr-4">
                  <dt className="inline text-gray-500">Last updated</dt>{' '}
                  <dd className="inline text-gray-700">
                    <time dateTime="2023-23-01">
                      {/* {page.slug} */}
                    </time>
                  </dd>
                </div>
                <div className="mt-2 sm:mt-0 sm:pl-4">
                  <dt className="inline text-gray-500">Published</dt>{' '}
                  <dd className="inline text-gray-700">
                    <time dateTime="2023-31-01">
                      {/* {page.slug} */}
                    </time>
                  </dd>
                </div>
              </dl>

              <h2 className="text-base font-semibold leading-6 text-gray-900 mt-16">SEO Parameters</h2>
              <dl className="mt-6 grid grid-cols-1 text-sm leading-6 sm:grid-cols-2">
                <div className="sm:pr-4">
                  <dt className="inline text-gray-500">Issued on</dt>{' '}
                  <dd className="inline text-gray-700">
                    <time dateTime="2023-23-01">January 23, 2023</time>
                  </dd>
                </div>
                <div className="mt-2 sm:mt-0 sm:pl-4">
                  <dt className="inline text-gray-500">Due on</dt>{' '}
                  <dd className="inline text-gray-700">
                    <time dateTime="2023-31-01">January 31, 2023</time>
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-start-3">
              {/* Activity feed */}
              <h2 className="text-sm font-semibold leading-6 text-gray-900">Activity</h2>
              <ul role="list" className="mt-6 space-y-6">
                {activity.map((activityItem, activityItemIdx) => (
                  <li key={activityItem.id} className="relative flex gap-x-4">
                    <div
                      className={classNames(
                        activityItemIdx === activity.length - 1 ? 'h-6' : '-bottom-6',
                        'absolute left-0 top-0 flex w-6 justify-center',
                      )}
                    >
                      <div className="w-px bg-gray-200" />
                    </div>
                    {activityItem.type === 'commented' ? (
                      <>
                        <img
                          alt=""
                          src={activityItem.person.imageUrl}
                          className="relative mt-3 h-6 w-6 flex-none rounded-full bg-gray-50"
                        />
                        <div className="flex-auto rounded-md p-3 ring-1 ring-inset ring-gray-200">
                          <div className="flex justify-between gap-x-4">
                            <div className="py-0.5 text-xs leading-5 text-gray-500">
                              <span className="font-medium text-gray-900">{activityItem.person.name}</span> commented
                            </div>
                            <time
                              dateTime={activityItem.dateTime}
                              className="flex-none py-0.5 text-xs leading-5 text-gray-500"
                            >
                              {activityItem.date}
                            </time>
                          </div>
                          <p className="text-sm leading-6 text-gray-500">{activityItem.comment}</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="relative flex h-6 w-6 flex-none items-center justify-center bg-white">
                          {activityItem.type === 'paid' ? (
                            <CheckCircleIcon aria-hidden="true" className="h-6 w-6 text-indigo-600" />
                          ) : (
                            <div className="h-1.5 w-1.5 rounded-full bg-gray-100 ring-1 ring-gray-300" />
                          )}
                        </div>
                        <p className="flex-auto py-0.5 text-xs leading-5 text-gray-500">
                          <span className="font-medium text-gray-900">{activityItem.person.name}</span>{' '}
                          {activityItem.type} the invoice.
                        </p>
                        <time
                          dateTime={activityItem.dateTime}
                          className="flex-none py-0.5 text-xs leading-5 text-gray-500"
                        >
                          {activityItem.date}
                        </time>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        }
      </div>
    </main >
  )
}