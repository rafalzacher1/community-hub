import React from 'react';
import { Link } from 'react-router';

import {
  CreditCardIcon,
  ShieldCheckIcon,
  UserCircleIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, SVGProps } from "react";

type NavItem = {
  name: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

// Secondary navigation items
const secondaryNavigation: NavItem[] = [
  { name: "My Profile", href: "/dashboard/profile", icon: UserCircleIcon },
  { name: "My membership", href: "/dashboard/membership", icon: ShieldCheckIcon },
  { name: "My groups", href: "/dashboard/my-groups", icon: UsersIcon },
  { name: "Upcoming events", href: "/dashboard/upcoming-events", icon: CreditCardIcon },
  { name: "Manage events", href: "/dashboard/events", icon: CreditCardIcon },
  { name: "Groups (admin)", href: "/dashboard/groups", icon: UsersIcon },
  { name: "Directory", href: "/dashboard/directory", icon: UsersIcon },
  { name: "Admin members", href: "/dashboard/members", icon: UsersIcon },
  { name: "Audit log", href: "/dashboard/audit-log", icon: ShieldCheckIcon },
  { name: "Custom fields", href: "/dashboard/custom-fields", icon: ShieldCheckIcon },
  { name: "Mail", href: "/dashboard/mail", icon: CreditCardIcon },
  { name: "Campaigns", href: "/dashboard/campaigns", icon: CreditCardIcon },
  { name: "Reminder templates", href: "/dashboard/reminder-templates", icon: CreditCardIcon },
  { name: "Renewal email log", href: "/dashboard/renewal-reminder-log", icon: CreditCardIcon },
  { name: "Users", href: "/dashboard/users", icon: UsersIcon },
  { name: "Approvals", href: "/dashboard/approvals", icon: ShieldCheckIcon },
  { name: "Site admins", href: "/dashboard/admins", icon: ShieldCheckIcon },
  { name: "Pages", href: "/dashboard/page", icon: CreditCardIcon },
  { name: "Public navigation", href: "/dashboard/site-navigation", icon: CreditCardIcon },
  { name: "GDPR & retention", href: "/dashboard/gdpr", icon: ShieldCheckIcon },
];

function classNames(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

type NavigationProps = {
  currentPage?: string;
};

export default function Example({ currentPage }: NavigationProps) {
  const updatedNavigation = secondaryNavigation.map(item => ({
    ...item,
    current: item.href === currentPage
  }));

  return (
    <aside className="flex overflow-x-auto border-b border-gray-900/5 py-4 lg:block lg:w-64 lg:flex-none lg:border-0 lg:py-20">
      <nav aria-label="Dashboard" className="flex-none px-4 sm:px-6 lg:px-0">
        <ul role="list" className="flex gap-x-3 gap-y-1 whitespace-nowrap lg:flex-col">
          {updatedNavigation.map(({ name, href, icon: Icon, current }) => (
            <li key={name}>
              <Link
                to={href}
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
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  )
}