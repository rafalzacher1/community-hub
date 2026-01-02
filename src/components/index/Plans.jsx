'use client'
import React from 'react';
import { useState } from 'react'
import { Radio, RadioGroup } from '@headlessui/react'
import { CheckIcon } from '@heroicons/react/20/solid'

const tiers = [
  {
    name: 'Member',
    id: 'tier-member',
    description: 'Join UKSEDS as a Member to access exclusive events, and career development opportunities in the space sector.',
    features: [
      'Exclusive Access to Events',
      'Hands-On Project Involvement',
      'Career Development',
      'Members-Only Resources',
      'Exclusive Online Community'],
    featured: false,
    cta: 'Join Now',
  },
  {
    name: 'Alumni',
    id: 'tier-alumni',
    description: 'Stay connected as a UKSEDS Alumni and continue benefiting from networking, career support, and industry events.',
    features: [
      'Exclusive Networking Opportunities',
      'Career Support',
      'Alumni Directory',
      'Invitations to Events',
      'Invited to Contribute',
    ],
    featured: false,
    cta: 'Stay Connected',
  },
  {
    name: 'Branch',
    id: 'tier-branch',
    description: 'Become a UKSEDS Branch to access resources, funding, and collaboration opportunities for your university’s space society.',
    features: [
      'Access to Resources',
      'Networking for Your Society',
      'Collaboration Opportunities',
      'Promotion and Visibility',
      'Exclusive Branch Support',
    ],
    featured: true,
    cta: 'Get Started',
  },
]

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

export default function Plans() {

  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-base font-semibold leading-7 text-red-600">Membership Plans</h2>
          <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Choose the Plan That Fits Your Space Journey
          </p>
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-8 text-gray-600">
          Our membership plans are designed to provide you with the resources, opportunities, and support you need at every stage of your space journey. Whether you're a student, alumni, or part of a university society, UKSEDS has a plan tailored to help you grow, connect, and thrive in the space industry.
        </p>
        <div className="isolate mx-auto mt-10 grid max-w-md grid-cols-1 gap-8 lg:mx-0 lg:max-w-none lg:grid-cols-3">
          {tiers.map((tier) => (
            <div
              key={tier.id}
              className={classNames(
                tier.featured ? 'bg-gray-900 ring-gray-900' : 'ring-gray-200',
                'rounded-3xl p-8 ring-1 xl:p-10',
              )}
            >
              <h3
                id={tier.id}
                className={classNames(
                  tier.featured ? 'text-white' : 'text-gray-900',
                  'text-lg font-semibold leading-8',
                )}
              >
                {tier.name}
              </h3>
              <p className={classNames(tier.featured ? 'text-gray-300' : 'text-gray-600', 'mt-4 text-sm leading-6')}>
                {tier.description}
              </p>
              <a
                href={`/register?plan=${tier.name.toLowerCase()}`}
                aria-describedby={tier.id}
                className={classNames(
                  tier.featured
                    ? 'bg-white/10 text-white hover:bg-white/20 focus-visible:outline-white'
                    : 'bg-red-600 text-white shadow-sm hover:bg-red-500 focus-visible:outline-red-600',
                  'mt-6 block rounded-md px-3 py-2 text-center text-sm font-semibold leading-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2',
                )}
              >
                {tier.cta}
              </a>
              <ul
                role="list"
                className={classNames(
                  tier.featured ? 'text-gray-300' : 'text-gray-600',
                  'mt-8 space-y-3 text-sm leading-6 xl:mt-10',
                )}
              >
                {tier.features.map((feature) => (
                  <li key={feature} className="flex gap-x-3">
                    <CheckIcon
                      aria-hidden="true"
                      className={classNames(tier.featured ? 'text-white' : 'text-red-600', 'h-6 w-5 flex-none')}
                    />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
