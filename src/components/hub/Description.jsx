import React from 'react';

// Define the content as an array of objects
const contentList = [
  {
    heading: "Deploy faster",
    subheading: "A better workflow",
    sections: [
      {
        paragraphs: [
          "Faucibus commodo massa rhoncus, volutpat. Dignissim sed eget risus enim. Mattis mauris semper sed amet vitae sed turpis id. Id dolor praesent donec est. Odio penatibus risus viverra tellus varius sit neque erat velit. Faucibus commodo massa rhoncus, volutpat. Dignissim sed eget risus enim. Mattis mauris semper sed amet vitae sed turpis id.",
          "Et vitae blandit facilisi magna lacus commodo. Vitae sapien duis odio id et. Id blandit molestie auctor fermentum dignissim. Lacus diam tincidunt ac cursus in vel. Mauris varius vulputate et ultrices hac adipiscing egestas."
        ]
      },
      {
        paragraphs: [
          "Erat pellentesque dictumst ligula porttitor risus eget et eget. Ultricies tellus felis id dignissim eget. Est augue maecenas risus nulla ultrices congue nunc tortor.",
          "Et vitae blandit facilisi magna lacus commodo. Vitae sapien duis odio id et. Id blandit molestie auctor fermentum dignissim. Lacus diam tincidunt ac cursus in vel. Mauris varius vulputate et ultrices hac adipiscing egestas. Iaculis convallis ac tempor et ut. Ac lorem vel integer orci."
        ]
      }
    ],
    button: {
      href: "#",
      text: "Get started"
    }
  }
];

export default function Example() {
  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-none">
          {contentList.map((content, index) => (
            <React.Fragment key={index}>
              <p className="text-base font-semibold leading-7 text-indigo-600">{content.heading}</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">{content.subheading}</h1>
              <div className="mt-10 grid max-w-xl grid-cols-1 gap-8 text-base leading-7 text-gray-700 lg:max-w-none lg:grid-cols-2">
                {content.sections.map((section, idx) => (
                  <div key={idx}>
                    {section.paragraphs.map((paragraph, pidx) => (
                      <p key={pidx} className={pidx > 0 ? "mt-8" : ""}>{paragraph}</p>
                    ))}
                  </div>
                ))}
              </div>
              <div className="mt-10 flex">
                <a
                  href={content.button.href}
                  className="rounded-md bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  {content.button.text}
                </a>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
