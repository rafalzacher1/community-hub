import React, { useEffect, useState } from 'react';
import { Popover, PopoverButton, PopoverGroup, PopoverPanel, Menu, MenuButton, MenuItem, MenuItems, Disclosure, DisclosureButton, DisclosurePanel } from '@headlessui/react'
import { BellIcon, Bars3Icon, XMarkIcon, ChevronDownIcon } from '@heroicons/react/24/outline'

// Profile data for logged-in users
const profile = {
  name: 'Tom Cook',
  email: 'tom@example.com',
  avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80',
};

// Profile links for logged-in users
const profileLinks = [
  { name: 'Your Profile', href: '/dashboard/profile' },
  { name: 'Settings', href: '#' },
  { name: 'My tickets', href: '#'},
  { name: 'Sign out', href: '/api/logout', isLogout: true },
];

const navigation = {
  "categories": [
    {
      "name": "About",
      "subcategories": [
        {
          "categoryName": "Get to know us",
          "items": [
            {
              "name": "Who Are We",
              "href": "/about"
            },
            {
              "name": "[Our Supporters]",
              "href": "/supporters"
            }
          ]
        },
        {
          "categoryName": "Community Hub",
          "items": [
            {
              "name": "[About the Hub]",
              "href": "/hub/about"
            },
            {
              "name": "[Code of Conduct]",
              "href": "/hub/code-of-conduct"
            },
            {
              "name": "[Getting Started]",
              "href": "/hub/getting-started"
            },
            {
              "name": "[Community Forum]",
              "href": "/hub/forums/community"
            }
          ]
        }
      ]
    },
    {
      "name": "Get Involved",
      "subcategories": [
        {
          "categoryName": "Network",
          "items": [
            {
              "name": "[The Network Space]",
              "href": "/hub/network"
            },
            {
              "name": "[Find Members]",
              "href": "/users/members"
            },
            {
              "name": "[Find Branches]",
              "href": "/users/branches"
            },
            {
              "name": "[Representatives]",
              "href": "/users/representatives"
            }
          ]
        },
        {
          "categoryName": "Competitions",
          "items": [
            {
              "name": "Competition Central",
              "href": "/hub/competition"
            },
            {
              "name": "[National Rocketry Championship]",
              "href": "/hub/competition/nrc"
            },
            {
              "name": "[Olympus Rover Trials]",
              "href": "/hub/competition/ort"
            },
            {
              "name": "[Satellite Design Competition]",
              "href": "/hub/competition/sdc"
            },
            {
              "name": "[In-Orbit Servicing and Manufacturing]",
              "href": "/hub/competition/iosm"
            },
            {
              "name": "[Mach-24 Launch & CanSat]",
              "href": "/hub/competition/mlc"
            },
            {
              "name": "[Project Odyssey]",
              "href": "/hub/competition/pd"
            }
          ]
        },
        {
          "categoryName": "Events",
          "items": [
            {
              "name": "Orbit of Events",
              "href": "/hub/events"
            },
            {
              "name": "NSSC",
              "href": "#"
            },
            {
              "name": "Research Symposium",
              "href": "/hub/research-symposium"
            },
            {
              "name": "Event Refund Policy",
              "href": "/refunds/event"
            },
          ]
        }
      ]
    },
    {
      "name": "Opportunities",
      "subcategories": [
        {
          "categoryName": "Employment",
          "items": [
            {
              "name": "Volunteer",
              "href": "/team"
            },
            {
              "name": "Space Careers",
              "href": "#"
            }
          ]
        },
        {
          "categoryName": "Projects",
          "items": [
            {
              "name": "Space Projects",
              "href": "#"
            }
          ]
        },
        {
          "categoryName": "Outreach",
          "items": [
            {
              "name": "Outreach",
              "href": "/outreach"
            },
            {
              "name": "Bursaries",
              "href": "/bursaries"
            },
            {
              "name": "Campaigns",
              "href": "/campaigns"
            }
          ]
        },
        {
          "categoryName": "Sponsorship",
          "items": [
            {
              "name": "Sponsorship",
              "href": "/sponsorship"
            }
          ]
        }
      ]
    }
  ],
  "other": [
    {
      "name": "Shop",
      "href": "#"
    }
  ]
}

export default function Example() {
  // const [navigation, setNavigation] = useState({ categories: [], other: [] });
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Check login status when component mounts
  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch('/dashboard/check-session'); // Your API to check session
        if (response.ok) {
          setIsLoggedIn(true); // Set as logged in if session is valid
        } else {
          setIsLoggedIn(false); // Otherwise, set as logged out
        }
      } catch (error) {
        console.error('Error checking session:', error);
        setIsLoggedIn(false);
      }
    }

    checkSession();

    // Fetch navigation data from the API
    // const fetchNavigation = async () => {
    //   try {
    //     const response = await fetch('/api/navigation');
    //     const data = await response.json();
    //     setNavigation(data);
    //   } catch (error) {
    //     console.error('Error fetching navigation data:', error);
    //   }
    // };

    // fetchNavigation();
  }, []);

  return (
    <div className="bg-gray-800">
      <header className="relative bg-gray-800">
        <nav aria-label="Top" className="mx-auto max-w-7xl sm:px-6 lg:px-8">
          <div className="px-4 pb-14 sm:px-0 sm:pb-0">
            <div className="flex h-16 items-center justify-between">
              {/* Logo */}
              <div className="flex flex-1">
                <a href="/">
                  <span className="sr-only">Your Company</span>
                  <img
                    alt=""
                    src="/img/common/white_logo.png"
                    className="h-8 w-auto"
                  />
                </a>
              </div>

              {/* Flyout menus (desktop only, lg and up) */}
              <PopoverGroup className="hidden lg:flex lg:flex-1 lg:self-stretch lg:justify-center z-50">
                <div className="flex h-14 w-full space-x-4 overflow-x-auto border-t px-4 pb-px lg:h-full lg:justify-center lg:overflow-visible lg:border-t-0 lg:pb-0">
                  {navigation.categories.map((category, categoryIdx) => (
                    <Popover key={categoryIdx} className="flex">
                      <div className="relative flex">
                        <PopoverButton className="relative z-10 -mb-px inline-flex items-center border-none pt-px text-sm font-medium text-white transition-colors duration-200 ease-out hover:text-white data-[open]:border-b-2 data-[open]:border-white focus:outline-none">
                          <span className="inline-block">{category.name}</span>
                        </PopoverButton>
                      </div>

                      <PopoverPanel
                        transition
                        className="absolute inset-x-0 top-full text-gray-500 transition data-[closed]:opacity-0 data-[enter]:duration-200 data-[leave]:duration-150 data-[enter]:ease-out data-[leave]:ease-in sm:text-sm"
                      >
                        {/* Presentational element used to render the bottom shadow */}
                        <div aria-hidden="true" className="absolute inset-0 top-1/2 bg-white shadow" />

                        <div className="relative bg-gray-800">
                          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                            <div className="grid grid-cols-1 items-start gap-x-6 gap-y-10 pb-12 pt-10 md:grid-cols-4 lg:gap-x-8">
                              {category.subcategories.map((subcat, index) => (
                                <div key={index} className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-1 lg:gap-x-8">
                                  <p id={`${subcat.categoryName}-heading`} className="font-medium text-white">
                                    {subcat.categoryName}
                                  </p>
                                  <ul
                                    role="list"
                                    aria-labelledby={`${subcat.categoryName}-heading`}
                                    className="mt-4 space-y-6 border-t border-gray-200 pt-6 sm:space-y-4"
                                  >
                                    {subcat.items.map((item) => (
                                      <li key={item.name} className="flex">
                                        <a href={item.href} className="text-gray-300 hover:text-white">
                                          {item.name}
                                        </a>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </PopoverPanel>
                    </Popover>
                  ))}

                  {navigation.other.map((item) => (
                    <a
                      key={item.name}
                      href={item.href}
                      className="flex items-center text-sm font-medium text-white hover:text-white"
                    >
                      {item.name}
                    </a>
                  ))}
                </div>
              </PopoverGroup>

              {/* Right side: notifications (when logged in), login, mobile menu button */}
              <div className="flex flex-1 items-center justify-end">
                <div className="flex items-center">
                  {isLoggedIn && (
                    <button
                      type="button"
                      className="relative flex-shrink-0 rounded-full bg-gray-800 p-1 text-gray-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-800"
                    >
                      <span className="sr-only">View notifications</span>
                      <BellIcon aria-hidden="true" className="h-6 w-6" />
                    </button>
                  )}

                  {/* Conditionally render profile dropdown or login button */}
                    {/* Profile dropdown */}
                    {isLoggedIn ? (
                      <Menu as="div" className="relative ml-4 flex-shrink-0">
                        <div>
                          <MenuButton className="relative flex rounded-full bg-gray-800 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-800">
                            <img
                              alt="User avatar."
                              src={profile.avatarUrl}
                              className="h-8 w-8 rounded-full"
                            />
                          </MenuButton>
                        </div>
                        <MenuItems
                          transition
                          className="absolute right-0 z-10 mt-2 w-48 origin-top-right rounded-md bg-white py-1 shadow-lg ring-1 ring-black ring-opacity-5 transition focus:outline-none"
                        >
                          {profileLinks.map((link) => (
                            <MenuItem key={link.name}>
                              {link.isLogout ? (
                                <form method="post" action="/api/logout" className="block">
                                  <button type="submit" className="block w-full px-4 py-2 text-left text-sm text-gray-700">
                                    {link.name}
                                  </button>
                                </form>
                              ) : (
                                <a href={link.href} className="block px-4 py-2 text-sm text-gray-700">
                                  {link.name}
                                </a>
                              )}
                            </MenuItem>
                          ))}
                        </MenuItems>
                      </Menu>
                    ) : (
                      <a
                        href="/login"
                        className="ml-4 flex-shrink-0 bg-gray-800 text-white px-3 py-2 rounded-md text-base font-medium"
                      >
                        Login
                      </a>
                    )}
                </div>

                {/* Mobile menu button (tablet and mobile), right of Login */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="ml-4 inline-flex lg:hidden items-center justify-center rounded-md p-2 text-gray-300 hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="mobile-menu"
                >
                  <span className="sr-only">Open main menu</span>
                  {mobileMenuOpen ? (
                    <XMarkIcon aria-hidden="true" className="h-6 w-6" />
                  ) : (
                    <Bars3Icon aria-hidden="true" className="h-6 w-6" />
                  )}
                </button>
              </div>
            </div>

            {/* Mobile menu panel (tablet and mobile) */}
            <div
              id="mobile-menu"
              className={`lg:hidden overflow-hidden transition-all duration-200 ease-out ${mobileMenuOpen ? 'max-h-[80vh] opacity-100' : 'max-h-0 opacity-0'}`}
              aria-hidden={!mobileMenuOpen}
            >
              <div className="border-t border-gray-700 bg-gray-800 px-4 pb-4 pt-4">
                <nav className="flex flex-col gap-1 space-y-1">
                  {navigation.categories.map((category, categoryIdx) => (
                    <Disclosure key={categoryIdx} as="div" defaultOpen={false}>
                      <DisclosureButton className="group flex w-full items-center justify-between rounded-md py-2.5 px-3 text-left text-sm font-medium text-white hover:bg-gray-700">
                        <span>{category.name}</span>
                        <ChevronDownIcon className="h-5 w-5 shrink-0 transition-transform group-data-[open]:rotate-180" />
                      </DisclosureButton>
                      <DisclosurePanel className="pt-1 pb-2">
                        <div className="space-y-1 pl-3">
                          {category.subcategories.map((subcat, subIdx) => (
                            <div key={subIdx} className="space-y-1">
                              <p className="text-xs font-medium uppercase tracking-wider text-gray-400 pt-2 first:pt-0">
                                {subcat.categoryName}
                              </p>
                              {subcat.items.map((item) => (
                                <a
                                  key={item.name}
                                  href={item.href}
                                  onClick={() => setMobileMenuOpen(false)}
                                  className="block rounded-md py-2 px-3 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                                >
                                  {item.name}
                                </a>
                              ))}
                            </div>
                          ))}
                        </div>
                      </DisclosurePanel>
                    </Disclosure>
                  ))}
                  {navigation.other.map((item) => (
                    <a
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="block rounded-md py-2.5 px-3 text-sm font-medium text-white hover:bg-gray-700"
                    >
                      {item.name}
                    </a>
                  ))}
                </nav>
              </div>
            </div>
          </div>
        </nav>
      </header>
    </div>
  )
}