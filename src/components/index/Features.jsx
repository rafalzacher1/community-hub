import React from 'react';
import { FingerPrintIcon, ArrowPathIcon, CloudArrowUpIcon, LockClosedIcon } from '@heroicons/react/24/outline'

const content = {
  heading: "Why Choose UKSEDS?",
  subHeading: "Unlock Your Potential in Space",
  description: "UKSEDS is dedicated to empowering the next generation of space leaders. As the UK’s leading student space charity, we offer hands-on opportunities to work on groundbreaking projects, connect with industry professionals, and gain the skills necessary to succeed in the space sector. With a focus on inclusivity, innovation, and real-world experience, UKSEDS is the perfect platform for students passionate about space exploration and technology. Join us today and be part of shaping the future of space!"
}

const features = [
  {
    name: 'Empowering the Next Generation of Space Leaders',
    description:
      'UKSEDS provides students with the resources, skills, and opportunities to become leaders in the space industry. From hands-on projects to networking with industry professionals, UKSEDS helps students build a strong foundation for a future in space exploration and technology.',
    icon: FingerPrintIcon,
  },
  {
    name: 'Student-Led Projects and Innovation',
    description:
      'UKSEDS is driven by student initiatives, offering members the chance to work on real-world space projects. Whether it’s developing CubeSats, competing in rocketry challenges, or conducting cutting-edge space research, students get the chance to actively contribute to space exploration and innovation.',
    icon: ArrowPathIcon,
  },
  {
    name: 'Access to Industry Opportunities',
    description:
      'UKSEDS connects students with a wide network of space industry professionals, companies, and organizations. Through events, conferences, internships, and mentorships, members gain valuable industry experience and make connections that propel their careers in the space sector.',
    icon: CloudArrowUpIcon,
  },
  {
    name: 'Promoting Inclusivity and Diversity in Space',
    description:
      'UKSEDS is committed to creating an inclusive environment where students of all backgrounds can engage with and contribute to space science, engineering, and exploration. By offering support for underrepresented groups and encouraging diverse perspectives, UKSEDS fosters a community that welcomes everyone passionate about space.',
    icon: LockClosedIcon,
  },
]

export default function Features() {
  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl lg:text-center">
          <h2 className="text-base font-semibold leading-7 text-red-700">{content.subHeading}</h2>
          <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
            {content.heading}
          </p>
          <p className="mt-6 text-lg leading-8 text-gray-600">
            {content.description}
          </p>
        </div>
        <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-4xl">
          <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-10 lg:max-w-none lg:grid-cols-2 lg:gap-y-16">
            {features.map((feature) => (
              <div key={feature.name} className="relative pl-16">
                <dt className="text-base font-semibold leading-7 text-gray-900">
                  <div className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-red-700">
                    <feature.icon aria-hidden="true" className="h-6 w-6 text-white" />
                  </div>
                  {feature.name}
                </dt>
                <dd className="mt-2 text-base leading-7 text-gray-600">{feature.description}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
}
