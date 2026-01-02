import React from 'react';
import { Disclosure, DisclosureButton, DisclosurePanel } from '@headlessui/react'
import { MinusSmallIcon, PlusSmallIcon } from '@heroicons/react/24/outline'

const faqs = [
  {
    question: "What is UKSEDS?",
    answer:
      "UKSEDS (UK Students for the Exploration and Development of Space) is the UK’s national student space society. We bring together students from universities across the UK who share a passion for space exploration, science, engineering, and technology. Our goal is to empower the next generation of space leaders by providing opportunities for hands-on projects, industry networking, and professional development.",
  },
  {
    question: "Who can join UKSEDS?",
    answer:
      "Anyone with an interest in space is welcome to join UKSEDS! Whether you're a student, recent graduate, or part of a university space society, UKSEDS is open to all individuals who want to engage with the space sector, participate in projects, and access career opportunities.",
  },
  {
    question: "How can I become a UKSEDS Member?",
    answer:
      "You can easily sign up by visiting our Membership page on the website. Fill out the registration form, choose your plan (e.g., Member, Alumni, or Branch), and start enjoying all the benefits UKSEDS has to offer! <a href='/register' class='text-red-600'>Click here to join!</a>",
  },
  {
    question: "Can I participate in UKSEDS projects as a Member?",
    answer:
      "Yes! As a Member, you can join various student-led space projects, such as CubeSats, rocketry challenges, and more. These projects are an excellent way to gain hands-on experience in space exploration and contribute to real-world innovations.",
  },
  {
    question: "Are there any costs associated with becoming a UKSEDS Member?",
    answer:
      "No, becoming a UKSEDS Member is completely free! We believe in making our community accessible to all students passionate about space, and there are no membership fees to join. As a Member, you get access to all of our resources, events, and opportunities without any cost.",
  },
  {
    question: "How can UKSEDS help me with my space career?",
    answer:
      "UKSEDS offers a wealth of resources to support your career, including access to internships, job opportunities, mentorship programs, and networking events. Our community of professionals and industry partners can help you build connections and gain valuable insight into the space sector.",
  },
  {
    question: "Can I volunteer with UKSEDS?",
    answer:
      "Yes! We welcome volunteers to help with organizing events, managing projects, or supporting our outreach initiatives. Volunteering with UKSEDS is a great way to gain experience, build your resume, and make an impact on the space community. <a href='/team' class='text-red-600'>Click here to learn more</a>",
  },
  {
    question: "How can I support UKSEDS if I’m not a Member?",
    answer:
      "Even if you're not a member, there are several ways you can support UKSEDS. You can make a donation to help fund our projects, events, and initiatives, enabling us to continue offering valuable opportunities to students. Organizations and companies can sponsor our events or student-led projects, helping to bring them to life and support the next generation of space leaders. Additionally, if you're in the space industry, you can partner with us to collaborate on research, events, or educational programs. Lastly, you can promote UKSEDS within your own networks to help raise awareness and expand our reach in the space community. <a href='/sponsors' class='text-red-600'>Click here to become a sponsor!</a>",
  },
]

export default function FAQ() {
  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32 lg:px-8 lg:py-40">
        <div className="mx-auto max-w-4xl divide-y divide-gray-900/10">
          <h2 className="text-2xl font-bold leading-10 tracking-tight text-gray-900">Frequently asked questions</h2>
          <dl className="mt-10 space-y-6 divide-y divide-gray-900/10">
            {faqs.map((faq) => (
              <Disclosure key={faq.question} as="div" className="pt-6">
                <dt>
                  <DisclosureButton className="group flex w-full items-start justify-between text-left text-gray-900">
                    <span className="text-base font-semibold leading-7">{faq.question}</span>
                    <span className="ml-6 flex h-7 items-center">
                      <PlusSmallIcon aria-hidden="true" className="h-6 w-6 group-data-[open]:hidden" />
                      <MinusSmallIcon aria-hidden="true" className="h-6 w-6 [.group:not([data-open])_&]:hidden" />
                    </span>
                  </DisclosureButton>
                </dt>
                <DisclosurePanel as="dd" className="mt-2 pr-12">
                  <p className="text-base leading-7 text-gray-600" dangerouslySetInnerHTML={{ __html: faq.answer }} />
                </DisclosurePanel>
              </Disclosure>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}
