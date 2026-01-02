import React, { useState } from 'react';
import { Dialog, DialogPanel } from '@headlessui/react'
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline'

const stats = [
  { label: 'Please contact us through enquiries@ukseds.org before sending anything to us by post. Our registered address is located in the footer.', value: 'Address' },
  { label: 'In 2013, UKSEDS turned 25. To celebrate, we put together an article on our history up to that point. You can read that article here.', value: 'UKSEDS History' },
]
const values = [
  {
    name: 'Be world-class',
    description:
      'Aut illo quae. Ut et harum ea animi natus. Culpa maiores et sed sint et magnam exercitationem quia. Ullam voluptas nihil vitae dicta molestiae et. Aliquid velit porro vero.',
  },
  {
    name: 'Share everything you know',
    description:
      'Mollitia delectus a omnis. Quae velit aliquid. Qui nulla maxime adipisci illo id molestiae. Cumque cum ut minus rerum architecto magnam consequatur. Quia quaerat minima.',
  },
  {
    name: 'Always learning',
    description:
      'Aut repellendus et officiis dolor possimus. Deserunt velit quasi sunt fuga error labore quia ipsum. Commodi autem voluptatem nam. Quos voluptatem totam.',
  },
  {
    name: 'Be supportive',
    description:
      'Magnam provident veritatis odit. Vitae eligendi repellat non. Eum fugit impedit veritatis ducimus. Non qui aspernatur laudantium modi. Praesentium rerum error deserunt harum.',
  },
  {
    name: 'Take responsibility',
    description:
      'Sit minus expedita quam in ullam molestiae dignissimos in harum. Tenetur dolorem iure. Non nesciunt dolorem veniam necessitatibus laboriosam voluptas perspiciatis error.',
  },
  {
    name: 'Enjoy downtime',
    description:
      'Ipsa in earum deserunt aut. Quos minus aut animi et soluta. Ipsum dicta ut quia eius. Possimus reprehenderit iste aspernatur ut est velit consequatur distinctio.',
  },
]
const team = [
  {
    name: 'Holly Whitehouse',
    role: 'Chair',
    imageUrl: 'https://ukseds.org/ignition/wp-content/uploads/elementor/thumbs/T02F6DCR1-U022BDQJ79V-fd4bb867082f-512-q4m42f3yadhnpmi42hxk2y4yukfd6ip3va9fxg0erc.jpg',
  },
  {
    name: 'Isaac Caletrío',
    role: 'Vice-Chair',
    imageUrl: 'https://ukseds.org/ignition/wp-content/uploads/elementor/thumbs/T02F6DCR1-U0170MADAPR-df16d0c9986f-512-q4m41366lto19ifquf7l1s8gjwzn9yesoozogbzhko.png',
  },
  {
    name: 'Yash Kumar',
    role: 'Treasurer',
    imageUrl: 'https://ukseds.org/ignition/wp-content/uploads/elementor/thumbs/T02F6DCR1-U02GTSP1CEB-f8b99f76a83d-512-q4m41440snpbl4edoxm7m9zx5av0hnij0tn5xly3eg.png',
  },
  {
    name: 'Raniah Ahmed',
    role: 'Secretary',
    imageUrl: 'https://ukseds.org/ignition/wp-content/uploads/elementor/thumbs/T02F6DCR1-U03CYJU5X98-27956d6c1f08-512-q4m41366lto19ifquf7l1s8gjwzn9yesoozogbzhko.jpg',
  },
  {
    name: 'Divyanshi Gupta',
    role: 'Chair',
    imageUrl: 'https://ukseds.org/ignition/wp-content/uploads/elementor/thumbs/WhatsApp-Image-2023-04-04-at-12.55.50-PM-q4m612n8027kefvhi1e0i4aab86lrh6rkzlck79320.jpeg',
  },
  {
    name: 'Ahlam Abdi',
    role: 'Chair',
    imageUrl: 'https://ukseds.org/ignition/wp-content/uploads/elementor/thumbs/T02F6DCR1-U020NLK8XCY-9d21af392b39-512-q4m3pab4spifhrkvrbk7qrg41r5qmrk4ea47j9hfp4.jpg',
  },
]

const teamTrustees = [
  {
    name: 'Andrew Bacon',
    role: 'Co-Founder and Chief Designer',
    company: "Space Forge"
  },
  {
    name: 'Jeremy Ambrose',
    role: 'Startup Partnerships Manager',
    company: ""
  },
  {
    name: 'Matjaz Viadmar',
    role: 'Lecturer in Engineering Management',
    company: "University of Edinburgh"
  },
  {
    name: 'Nick Shave',
    role: 'Managing Director',
    company: "Astroscale UK & Europe"
  },
  {
    name: 'Jacob Geer',
    role: 'Chief of Staff',
    company: "UK Space Agency"
  },
  {
    name: 'Katherine Courtney',
    role: 'Chair',
    company: "Global Network on Sustainability in Space (GNOSIS)"
  },
]

const blogPosts = [
  {
    id: 1,
    title: 'Vel expedita assumenda placeat aut nisi optio voluptates quas',
    href: '#',
    description:
      'Illo sint voluptas. Error voluptates culpa eligendi. Hic vel totam vitae illo. Non aliquid explicabo necessitatibus unde. Sed exercitationem placeat consectetur nulla deserunt vel. Iusto corrupti dicta.',
    imageUrl:
      'https://images.unsplash.com/photo-1496128858413-b36217c2ce36?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=3603&q=80',
    date: 'Mar 16, 2020',
    datetime: '2020-03-16',
    author: {
      name: 'Michael Foster',
      imageUrl:
        'https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80',
    },
  },
  // More posts...
]

export default function About() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="bg-white">
      <main className="isolate">
        {/* Hero section */}
        <div className="relative isolate -z-10">
          <svg
            aria-hidden="true"
            className="absolute inset-x-0 top-0 -z-10 h-[64rem] w-full stroke-gray-200 [mask-image:radial-gradient(32rem_32rem_at_center,white,transparent)]"
          >
            <defs>
              <pattern
                x="50%"
                y={-1}
                id="1f932ae7-37de-4c0a-a8b0-a6e3b4d44b84"
                width={200}
                height={200}
                patternUnits="userSpaceOnUse"
              >
                <path d="M.5 200V.5H200" fill="none" />
              </pattern>
            </defs>
            <svg x="50%" y={-1} className="overflow-visible fill-gray-50">
              <path
                d="M-200 0h201v201h-201Z M600 0h201v201h-201Z M-400 600h201v201h-201Z M200 800h201v201h-201Z"
                strokeWidth={0}
              />
            </svg>
            <rect fill="url(#1f932ae7-37de-4c0a-a8b0-a6e3b4d44b84)" width="100%" height="100%" strokeWidth={0} />
          </svg>
          <div
            aria-hidden="true"
            className="absolute left-1/2 right-0 top-0 -z-10 -ml-24 transform-gpu overflow-hidden blur-3xl lg:ml-24 xl:ml-48"
          >
            <div
              style={{
                clipPath:
                  'polygon(63.1% 29.5%, 100% 17.1%, 76.6% 3%, 48.4% 0%, 44.6% 4.7%, 54.5% 25.3%, 59.8% 49%, 55.2% 57.8%, 44.4% 57.2%, 27.8% 47.9%, 35.1% 81.5%, 0% 97.7%, 39.2% 100%, 35.2% 81.4%, 97.2% 52.8%, 63.1% 29.5%)',
              }}
              className="aspect-[801/1036] w-[50.0625rem] bg-gradient-to-tr from-[#ff80b5] to-[#9089fc] opacity-30"
            />
          </div>
          <div className="overflow-hidden">
            <div className="mx-auto max-w-7xl px-6 pb-32 pt-36 sm:pt-60 lg:px-8 lg:pt-32">
              <div className="mx-auto max-w-2xl gap-x-14 lg:mx-0 lg:flex lg:max-w-none lg:items-center">
                <div className="relative w-full lg:max-w-xl lg:shrink-0 xl:max-w-2xl">
                  <h1 className="text-pretty text-5xl font-semibold tracking-tight text-gray-900 sm:text-7xl">
                    Who We Are
                  </h1>

                  <p className="mt-8 text-pretty text-lg font-medium text-gray-500 sm:max-w-md sm:text-xl/8 lg:max-w-none">
                    UK Students for the Exploration and Development of Space (UKSEDS) is the UK’s national student space society. For over 30 years we have been supporting students and young professionals across the country by running events, providing resources, and teaching them new skills.
                  </p>

                  <p className="mt-4 text-pretty text-lg font-medium text-gray-500 sm:max-w-md sm:text-xl/8 lg:max-w-none">
                    Our alumni work throughout the global space sector in government, industry, and academia. Our annual National Student Space Conference brings more than 300 delegates (from students, to academia and industry) together to network, share knowledge, and discuss the challenges facing the sector.
                  </p>

                  <p className="mt-4 text-pretty text-lg font-medium text-gray-500 sm:max-w-md sm:text-xl/8 lg:max-w-none">
                    Our competitions, run in collaboration with leading companies, give students valuable technical and soft skills. At events and in schools all over the UK, our volunteers inspire and educate children and the public, building support for space.
                  </p>

                  <p className="mt-4 text-pretty text-lg font-medium text-gray-500 sm:max-w-md sm:text-xl/8 lg:max-w-none">
                    Online, our careers resource, <a href="https://www.spacecareers.uk/" target="_blank" className="text-red-600">SpaceCareers.uk</a>, is the number one website of its kind, serving hundreds of visitors every day, and has been recognised with an award from the Prime Minister.
                  </p>

                  <p className="mt-4 text-pretty text-lg font-medium text-gray-500 sm:max-w-md sm:text-xl/8 lg:max-w-none">
                    We are a unique organisation run entirely by students and young professional volunteers, and we have a unique insight into the UK space sector from a student perspective, using our expertise and data to advocate for development of the space skills pipeline.
                  </p>

                  <p className="mt-4 text-pretty text-lg font-medium text-gray-500 sm:max-w-md sm:text-xl/8 lg:max-w-none">
                    UKSEDS is the UK chapter of the global SEDS movement that includes sister organisations in the United States, Canada, India, and many other countries. We are a registered charity, no. 1182239.
                  </p>
                </div>

                <div className="mt-14 flex justify-end gap-8 sm:-mt-44 sm:justify-start sm:pl-20 lg:mt-0 lg:pl-0">
                  <div className="ml-auto w-44 flex-none space-y-8 pt-32 sm:ml-0 sm:pt-80 lg:order-last lg:pt-36 xl:order-none xl:pt-80">
                    <div className="relative">
                      <img
                        alt=""
                        src="https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&h=528&q=80"
                        className="aspect-[2/3] w-full rounded-xl bg-gray-900/5 object-cover shadow-lg"
                      />
                      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-gray-900/10" />
                    </div>
                  </div>
                  <div className="mr-auto w-44 flex-none space-y-8 sm:mr-0 sm:pt-52 lg:pt-36">
                    <div className="relative">
                      <img
                        alt=""
                        src="https://images.unsplash.com/photo-1485217988980-11786ced9454?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&h=528&q=80"
                        className="aspect-[2/3] w-full rounded-xl bg-gray-900/5 object-cover shadow-lg"
                      />
                      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-gray-900/10" />
                    </div>
                    <div className="relative">
                      <img
                        alt=""
                        src="https://images.unsplash.com/photo-1559136555-9303baea8ebd?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&crop=focalpoint&fp-x=.4&w=396&h=528&q=80"
                        className="aspect-[2/3] w-full rounded-xl bg-gray-900/5 object-cover shadow-lg"
                      />
                      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-gray-900/10" />
                    </div>
                  </div>
                  <div className="w-44 flex-none space-y-8 pt-32 sm:pt-0">
                    <div className="relative">
                      <img
                        alt=""
                        src="https://images.unsplash.com/photo-1670272504528-790c24957dda?ixlib=rb-4.0.3&ixid=MnwxMjA3fDF8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&crop=left&w=400&h=528&q=80"
                        className="aspect-[2/3] w-full rounded-xl bg-gray-900/5 object-cover shadow-lg"
                      />
                      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-gray-900/10" />
                    </div>
                    <div className="relative">
                      <img
                        alt=""
                        src="https://images.unsplash.com/photo-1670272505284-8faba1c31f7d?ixlib=rb-4.0.3&ixid=MnwxMjA3fDF8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&h=528&q=80"
                        className="aspect-[2/3] w-full rounded-xl bg-gray-900/5 object-cover shadow-lg"
                      />
                      <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-gray-900/10" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content section */}
        <div className="mx-auto -mt-12 max-w-7xl px-6 sm:mt-0 lg:px-8 xl:-mt-8">
          <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-none">
            <h2 className="text-pretty text-3xl font-semibold tracking-tight text-gray-900 sm:text-5xl">Our mission</h2>
            <div className="mt-6 flex flex-col gap-x-8 gap-y-20 lg:flex-row">
              <div className="lg:w-full lg:max-w-2xl lg:flex-auto">

                <ul className="list-disc pl-6 space-y-4 text-gray-600 text-xl">
                  <li>
                    To improve the knowledge base, skillsets and hands-on experience levels of students in the UK with an active interest in space.
                  </li>
                  <li>
                    To provide a forum through which students can become involved in the space community through government, industry, and academia, both nationally and internationally.
                  </li>
                  <li>
                    To promote the exploration of space, and the research and development of space-related technologies.
                  </li>
                </ul>

              </div>
              <div className="lg:flex lg:flex-auto lg:justify-center">
                <dl className="w-100 space-y-8 xl:w-80">
                  {stats.map((stat) => (
                    <div key={stat.label} className="flex flex-col-reverse gap-y-4">
                      <dt className="text-base/7 text-gray-600">{stat.label}</dt>
                      <dd className="text-3xl font-semibold tracking-tight text-gray-900">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </div>

        {/* Constitution and Rules */}
        <div className="mx-auto max-w-7xl px-6 pb-32 pt-36 sm:pt-60 lg:px-8 lg:pt-32">
          <div>
            <h2 className="text-pretty text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">Constitution and Rules</h2>

            <p className="mt-6 text-lg/8 text-gray-600">At UKSEDS, we are committed to transparency and accountability in all our operations. Our Constitution and Rules lay the foundation for our mission, governance, and activities, ensuring that we continue to serve our members and promote the growth of the space sector effectively.</p>

            <p className="mt-6 text-lg/8 text-gray-600">The <span class="font-bold">latest version of our Constitution</span> was approved on <span class="font-bold">18th February 2019</span>. It provides the framework for how UKSEDS is governed and outlines the rights and responsibilities of our members.
              <br />
              <a
                className="text-red-700"
                href="#"
              >Download the Constitution</a>
            </p>

            <p className="mt-6 text-lg/8 text-gray-600">The <span class="font-bold">UKSEDS Rules</span> were last approved on <span class="font-bold">26th March 2021</span>. These rules govern the day-to-day operations and conduct within our organization, ensuring that we maintain a professional, inclusive, and positive environment.
              <br />
              <a
                className="text-red-700"
                href="#"
              >Download the UKSEDS Rules</a>
            </p>

            <p className="mt-6 text-lg/8 text-gray-600">If you have any questions or need more information, please feel free to reach out to us.</p>
          </div>
        </div>


        {/* Logo cloud */}
        <div className="relative isolate -z-10">
          <div className="absolute inset-x-0 top-1/2 -z-10 flex -translate-y-1/2 justify-center overflow-hidden [mask-image:radial-gradient(50%_45%_at_50%_55%,white,transparent)]">
            <svg aria-hidden="true" className="h-[40rem] w-[80rem] flex-none stroke-gray-200">
              <defs>
                <pattern
                  x="50%"
                  y="50%"
                  id="e9033f3e-f665-41a6-84ef-756f6778e6fe"
                  width={200}
                  height={200}
                  patternUnits="userSpaceOnUse"
                  patternTransform="translate(-100 0)"
                >
                  <path d="M.5 200V.5H200" fill="none" />
                </pattern>
              </defs>
              <svg x="50%" y="50%" className="overflow-visible fill-gray-50">
                <path d="M-300 0h201v201h-201Z M300 200h201v201h-201Z" strokeWidth={0} />
              </svg>
              <rect fill="url(#e9033f3e-f665-41a6-84ef-756f6778e6fe)" width="100%" height="100%" strokeWidth={0} />
            </svg>
          </div>
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <h2 className="text-center text-lg/8 font-semibold text-gray-900">
              Proud corporate partners with
            </h2>
            <div className="mx-auto mt-10 grid max-w-lg grid-cols-4 items-center gap-x-8 gap-y-10 sm:max-w-xl sm:grid-cols-6 sm:gap-x-10 lg:mx-0 lg:max-w-none lg:grid-cols-5">
              <img

              />
              <img
                alt="Airbus"
                src="https://ukseds.org/ignition/wp-content/uploads/2022/10/AIRBUS_Blue-1024x379.png"
                width={316}
                height={96}
                className="col-span-2 max-h-16 w-full object-contain lg:col-span-1"
              />
              <img

              />
              <img
                alt="Skyrora"
                src="https://ukseds.org/ignition/wp-content/uploads/2022/10/2eab0dd7-d62d-4713-af37-2397934fbd47.png"
                width={316}
                height={96}
                className="col-span-2 max-h-16 w-full object-contain lg:col-span-1"
              />
              <img

              />
            </div>
          </div>
        </div>

        {/* Team section */}
        <div className="mx-auto mt-36 px-6 sm:mt-48 lg:px-8 pb-32">
          <div className="w-full mx-auto lg:mx-0">
            <h2 className="text-pretty text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">UKSEDS Management</h2>
            <p className="mt-6 text-lg/8 text-gray-600">
              UKSEDS is headed by an Executive Committee elected for one-year terms at our Annual General Meeting during our annual conference, and a Board of External Trustees appointed for three-year terms. The current committee was elected at the 35th conference in March 2023.
            </p>
          </div>

          <div>
            <h3 className="mt-12 text-pretty text-2xl font-semibold tracking-tight text-gray-900">The Executive Committee (2023/24)</h3>
            <ul
              role="list"
              className="mx-auto mt-20 grid max-w-2xl grid-cols-2 gap-x-8 gap-y-16 text-center sm:grid-cols-3 lg:mx-0 lg:max-w-none"
            >
              {team.map((person) => (
                <li key={person.name}>
                  <img alt="" src={person.imageUrl} className="mx-auto h-48 w-48 rounded-full" />
                  <h3 className="mt-6 text-base/7 font-semibold tracking-tight text-gray-900">{person.name}</h3>
                  <p className="text-sm/6 text-gray-600">{person.role}</p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mt-12 text-pretty text-2xl font-semibold tracking-tight text-gray-900">The External Trustees (2023/24)</h3>
            <ul
              role="list"
              className="mx-auto mt-20 grid max-w-2xl grid-cols-2 gap-x-8 gap-y-16 text-center sm:grid-cols-3 lg:mx-0 lg:max-w-none"
            >
              {teamTrustees.map((person) => (
                <li key={person.name}>
                  <h3 className="mt-6 text-base/7 font-semibold tracking-tight text-gray-900">{person.name}</h3>
                  <p className="text-sm/6 text-gray-600">{person.role}</p>
                  <p className="text-sm/6 text-gray-600">{person.company}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
    </div>
  )
}
