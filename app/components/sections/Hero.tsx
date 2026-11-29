import React, { useState, useCallback } from "react";
import { TextInput, Textarea } from "../ui/Input";

const initialStats = [
  { label: "Founded", value: "2021" },
  { label: "Employees", value: "37" },
  { label: "Countries", value: "12" },
  { label: "Raised", value: "$25M" },
];

type StatRow = { label: string; value: string };

type HeroContent = {
  companyValues: {
    heading: string;
    title: string;
    paragraphs: string[];
  };
  testimonial: {
    quote: string;
    author: string;
    logoSrc: string;
  };
  image: { src: string };
  ctaText: string;
  ctaHref: string;
};

const initialContent: HeroContent = {
  companyValues: {
    heading: "Company values",
    title: "On a mission to empower remote teams",
    paragraphs: [
      "Faucibus commodo massa rhoncus, volutpat. Dignissim sed eget risus enim. Mattis mauris semper sed amet vitae sed turpis id. Id dolor praesent donec est. Odio penatibus risus viverra tellus varius sit neque erat velit. Faucibus commodo massa rhoncus, volutpat. Dignissim sed eget risus enim. Mattis mauris semper sed amet vitae sed turpis id.",
      "Et vitae blandit facilisi magna lacus commodo. Vitae sapien duis odio id et. Id blandit molestie auctor fermentum dignissim. Lacus diam tincidunt ac cursus in vel. Mauris varius vulputate et ultrices hac adipiscing egestas. Iaculis convallis ac tempor et ut. Ac lorem vel integer orci.",
      "Et vitae blandit facilisi magna lacus commodo. Vitae sapien duis odio id et. Id blandit molestie auctor fermentum dignissim. Lacus diam tincidunt ac cursus in vel. Mauris varius vulputate et ultrices hac adipiscing egestas. Iaculis convallis ac tempor et ut. Ac lorem vel integer orci.",
    ],
  },
  testimonial: {
    quote:
      "Amet amet eget scelerisque tellus sit neque faucibus non eleifend. Integer eu praesent at a. Ornare arcu gravida natoque erat et cursus tortor.",
    author: "Judith Rogers, CEO at Workcation",
    logoSrc: "https://tailwindui.com/img/logos/workcation-logo-white.svg",
  },
  image: {
    src: "https://images.unsplash.com/photo-1630569267625-157f8f9d1a7e?ixlib=rb-4.0.3&auto=format&fit=crop&w=2669&q=80",
  },
  ctaText: "Learn more about our company",
  ctaHref: "#",
};

export default function Hero() {
  const [stats, setStats] = useState<StatRow[]>(() => initialStats.map((s) => ({ ...s })));
  const [content, setContent] = useState<HeroContent>(() =>
    JSON.parse(JSON.stringify(initialContent)) as HeroContent,
  );
  const [editing, setEditing] = useState(false);

  const setParagraph = useCallback((index: number, text: string) => {
    setContent((c) => {
      const next = { ...c, companyValues: { ...c.companyValues, paragraphs: [...c.companyValues.paragraphs] } };
      next.companyValues.paragraphs[index] = text;
      return next;
    });
  }, []);

  const addParagraph = useCallback(() => {
    setContent((c) => ({
      ...c,
      companyValues: {
        ...c.companyValues,
        paragraphs: [...c.companyValues.paragraphs, ""],
      },
    }));
  }, []);

  const removeParagraph = useCallback((index: number) => {
    setContent((c) => {
      if (c.companyValues.paragraphs.length <= 1) return c;
      const paragraphs = c.companyValues.paragraphs.filter((_: string, i: number) => i !== index);
      return { ...c, companyValues: { ...c.companyValues, paragraphs } };
    });
  }, []);

  const updateStat = useCallback((i: number, field: keyof StatRow, value: string) => {
    setStats((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], [field]: value };
      return next;
    });
  }, []);

  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mb-6 flex justify-end">
          {editing ? (
            <button type="button" onClick={() => setEditing(false)} className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
              Done
            </button>
          ) : (
            <button type="button" onClick={() => setEditing(true)} className="rounded-md border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
              Edit section
            </button>
          )}
        </div>
        <div className="mx-auto grid max-w-2xl grid-cols-1 items-start gap-x-8 gap-y-16 sm:gap-y-24 lg:mx-0 lg:max-w-none lg:grid-cols-2">
          <div className="lg:pr-4">
            <div className="relative overflow-hidden rounded-3xl bg-gray-900 px-6 pb-9 pt-64 shadow-2xl sm:px-12 lg:max-w-lg lg:px-8 lg:pb-8 xl:px-10 xl:pb-10">
              <img alt="" src={content.image.src} className="absolute inset-0 h-full w-full object-cover brightness-125 saturate-0" />
              <div className="absolute inset-0 bg-gray-900 mix-blend-multiply" />
              <div aria-hidden="true" className="absolute left-1/2 top-1/2 -ml-16 -translate-x-1/2 -translate-y-1/2 transform-gpu blur-3xl">
                <div
                  style={{
                    clipPath:
                      "polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)",
                  }}
                  className="aspect-[1097/845] w-[68.5625rem] bg-gradient-to-tr from-[#ff4694] to-[#776fff] opacity-40"
                />
              </div>
              <figure className="relative isolate">
                <svg fill="none" viewBox="0 0 162 128" aria-hidden="true" className="absolute -left-2 -top-4 -z-10 h-32 stroke-white/20">
                  <path
                    d="M65.5697 118.507L65.8918 118.89C68.9503 116.314 71.367 113.253 73.1386 109.71C74.9162 106.155 75.8027 102.28 75.8027 98.0919C75.8027 94.237 75.16 90.6155 73.8708 87.2314C72.5851 83.8565 70.8137 80.9533 68.553 78.5292C66.4529 76.1079 63.9476 74.2482 61.0407 72.9536C58.2795 71.4949 55.276 70.767 52.0386 70.767C48.9935 70.767 46.4686 71.1668 44.4872 71.9924L44.4799 71.9955L44.4726 71.9988C42.7101 72.7999 41.1035 73.6831 39.6544 74.6492C38.2407 75.5916 36.8279 76.455 35.4159 77.2394L35.4047 77.2457L35.3938 77.2525C34.2318 77.9787 32.6713 78.3634 30.6736 78.3634C29.0405 78.3634 27.5131 77.2868 26.1274 74.8257C24.7483 72.2185 24.0519 69.2166 24.0519 65.8071C24.0519 60.0311 25.3782 54.4081 28.0373 48.9335C30.703 43.4454 34.3114 38.345 38.8667 33.6325C43.5812 28.761 49.0045 24.5159 55.1389 20.8979C60.1667 18.0071 65.4966 15.6179 71.1291 13.7305C73.8626 12.8145 75.8027 10.2968 75.8027 7.38572C75.8027 3.6497 72.6341 0.62247 68.8814 1.1527C61.1635 2.2432 53.7398 4.41426 46.6119 7.66522C37.5369 11.6459 29.5729 17.0612 22.7236 23.9105C16.0322 30.6019 10.618 38.4859 6.47981 47.558L6.47976 47.558L6.47682 47.5647C2.4901 56.6544 0.5 66.6148 0.5 77.4391C0.5 84.2996 1.61702 90.7679 3.85425 96.8404L3.8558 96.8445C6.08991 102.749 9.12394 108.02 12.959 112.654L12.959 112.654L12.9646 112.661C16.8027 117.138 21.2829 120.739 26.4034 123.459L26.4033 123.459L26.4144 123.465C31.5505 126.033 37.0873 127.316 43.0178 127.316C47.5035 127.316 51.6783 126.595 55.5376 125.148L55.5376 125.148L55.5477 125.144C59.5516 123.542 63.0052 121.456 65.9019 118.881L65.5697 118.507Z"
                    id="hero-quote-path"
                  />
                  <use x={86} href="#hero-quote-path" />
                </svg>
                {editing ? (
                  <div className="space-y-3">
                    <TextInput className="text-xs text-white placeholder:text-gray-400" value={content.testimonial.logoSrc} onChange={(e) => setContent((c) => ({ ...c, testimonial: { ...c.testimonial, logoSrc: e.target.value } }))} placeholder="Logo URL" />
                    <TextInput className="text-xs text-white placeholder:text-gray-400" value={content.image.src} onChange={(e) => setContent((c) => ({ ...c, image: { src: e.target.value } }))} placeholder="Background image URL" />
                    <Textarea className="text-white" rows={3} value={content.testimonial.quote} onChange={(e) => setContent((c) => ({ ...c, testimonial: { ...c.testimonial, quote: e.target.value } }))} />
                    <TextInput className="text-sm text-white" value={content.testimonial.author} onChange={(e) => setContent((c) => ({ ...c, testimonial: { ...c.testimonial, author: e.target.value } }))} />
                  </div>
                ) : (
                  <>
                    <img alt="" src={content.testimonial.logoSrc} className="h-12 w-auto" />
                    <blockquote className="mt-6 text-xl font-semibold leading-8 text-white">
                      <Textarea renderMode="display" as="p" className="text-xl font-semibold leading-8 text-white" value={content.testimonial.quote} />
                    </blockquote>
                    <figcaption className="mt-6 text-sm leading-6 text-gray-300">
                      <strong className="font-semibold text-white">
                        <TextInput renderMode="display" as="span" value={content.testimonial.author} />
                      </strong>
                    </figcaption>
                  </>
                )}
              </figure>
            </div>
          </div>
          <div>
            <div className="text-base leading-7 text-gray-700 lg:max-w-lg">
              {editing ? (
                <>
                  <TextInput className="font-semibold text-indigo-600" value={content.companyValues.heading} onChange={(e) => setContent((c) => ({ ...c, companyValues: { ...c.companyValues, heading: e.target.value } }))} />
                  <TextInput className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl" value={content.companyValues.title} onChange={(e) => setContent((c) => ({ ...c, companyValues: { ...c.companyValues, title: e.target.value } }))} />
                  <div className="mt-6 max-w-xl space-y-4">
                    {content.companyValues.paragraphs.map((para, index) => (
                      <div key={index}>
                        <Textarea rows={3} value={para} onChange={(e) => setParagraph(index, e.target.value)} />
                        <button type="button" onClick={() => removeParagraph(index)} className="mt-1 text-xs text-red-600">
                          Remove
                        </button>
                      </div>
                    ))}
                    <button type="button" onClick={addParagraph} className="text-sm text-indigo-600">
                      + Add paragraph
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <TextInput renderMode="display" as="p" className="text-base font-semibold leading-7 text-indigo-600" value={content.companyValues.heading} />
                  <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                    <TextInput renderMode="display" as="span" value={content.companyValues.title} />
                  </h1>
                  <div className="max-w-xl">
                    {content.companyValues.paragraphs.map((paragraph, index) => (
                      <Textarea
                        key={index}
                        renderMode="display"
                        as="p"
                        className={index === 0 ? "mt-6" : "mt-8"}
                        value={paragraph}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
            <dl className="mt-10 grid grid-cols-2 gap-8 border-t border-gray-900/10 pt-10 sm:grid-cols-4">
              {stats.map((stat, statIdx) => (
                <div key={statIdx}>
                  {editing ? (
                    <>
                      <TextInput className="text-sm" value={stat.label} onChange={(e) => updateStat(statIdx, "label", e.target.value)} />
                      <TextInput className="mt-2 text-2xl font-bold" value={stat.value} onChange={(e) => updateStat(statIdx, "value", e.target.value)} />
                    </>
                  ) : (
                    <>
                      <dt className="text-sm font-semibold leading-6 text-gray-600">
                        <TextInput renderMode="display" as="span" value={stat.label} />
                      </dt>
                      <dd className="mt-2 text-3xl font-bold leading-10 tracking-tight text-gray-900">
                        <TextInput renderMode="display" as="span" value={stat.value} />
                      </dd>
                    </>
                  )}
                </div>
              ))}
            </dl>
            <div className="mt-10 flex">
              {editing ? (
                <div className="flex flex-wrap gap-3">
                  <TextInput value={content.ctaText} onChange={(e) => setContent((c) => ({ ...c, ctaText: e.target.value }))} placeholder="CTA text" />
                  <TextInput value={content.ctaHref} onChange={(e) => setContent((c) => ({ ...c, ctaHref: e.target.value }))} placeholder="CTA URL" />
                </div>
              ) : (
                <a href={content.ctaHref} className="text-base font-semibold leading-7 text-indigo-600">
                  <TextInput renderMode="display" as="span" value={content.ctaText} />{" "}
                  <span aria-hidden="true">&rarr;</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
