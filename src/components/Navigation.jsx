import React from 'react';
import classNames from 'classnames';

import {
  BellIcon,
  CreditCardIcon,
  CubeIcon,
  FingerPrintIcon,
  UserCircleIcon,
  UsersIcon,
} from '@heroicons/react/24/outline'

// Secondary navigation items
const secondaryNavigation = [
  { name: 'My Profile', href: '/dashboard/profile', icon: UserCircleIcon },
  { name: 'Mail', href: '/dashboard/mail', icon: CreditCardIcon },
  { name: 'Users', href: '/dashboard/users', icon: UsersIcon },
  { name: 'Pages', href: '/dashboard/pages', icon: CreditCardIcon },
]

// function classNames(...classes) {
//   return classes.filter(Boolean).join(' ')
// }

export default function Example({ currentPage }) {
  // Update current property dynamically based on the current page
  const updatedNavigation = secondaryNavigation.map(item => ({
    ...item,
    current: item.href === currentPage
  }));

  return (
    <aside className="flex overflow-x-auto border-b border-gray-900/5 py-4 lg:block lg:w-64 lg:flex-none lg:border-0 lg:py-20">
      <nav className="flex-none px-4 sm:px-6 lg:px-0">
        <ul role="list" className="flex gap-x-3 gap-y-1 whitespace-nowrap lg:flex-col">
          {updatedNavigation.map(({ name, href, icon: Icon, current }) => (
            <li key={name}>
              <a
                href={href}
                className={classNames(
                  current
                    ? 'bg-gray-50 text-indigo-600'
                    : 'text-gray-700 hover:bg-gray-50 hover:text-indigo-600',
                  'group flex gap-x-3 rounded-md py-2 pl-2 pr-3 text-sm font-semibold leading-6',
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={classNames(
                    current ? 'text-indigo-600' : 'text-gray-400 group-hover:text-indigo-600',
                    'h-6 w-6 shrink-0',
                  )}
                />
                {name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}