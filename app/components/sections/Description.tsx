// @ts-nocheck
import React, { useState, useCallback } from "react";
import { TextInput, Textarea } from "../ui/Input";

const initialBlock = {
  heading: "Deploy faster",
  subheading: "A better workflow",
  sections: [
    {
      paragraphs: [
        "Faucibus commodo massa rhoncus, volutpat. Dignissim sed eget risus enim. Mattis mauris semper sed amet vitae sed turpis id. Id dolor praesent donec est. Odio penatibus risus viverra tellus varius sit neque erat velit. Faucibus commodo massa rhoncus, volutpat. Dignissim sed eget risus enim. Mattis mauris semper sed amet vitae sed turpis id.",
        "Et vitae blandit facilisi magna lacus commodo. Vitae sapien duis odio id et. Id blandit molestie auctor fermentum dignissim. Lacus diam tincidunt ac cursus in vel. Mauris varius vulputate et ultrices hac adipiscing egestas.",
      ],
    },
    {
      paragraphs: [
        "Erat pellentesque dictumst ligula porttitor risus eget et eget. Ultricies tellus felis id dignissim eget. Est augue maecenas risus nulla ultrices congue nunc tortor.",
        "Et vitae blandit facilisi magna lacus commodo. Vitae sapien duis odio id et. Id blandit molestie auctor fermentum dignissim. Lacus diam tincidunt ac cursus in vel. Mauris varius vulputate et ultrices hac adipiscing egestas. Iaculis convallis ac tempor et ut. Ac lorem vel integer orci.",
      ],
    },
  ],
  button: { href: "#", text: "Get started" },
};

export default function Description() {
  const [content, setContent] = useState(() => JSON.parse(JSON.stringify(initialBlock)));
  const [editing, setEditing] = useState(false);

  const setParagraph = useCallback((sectionIdx, paraIdx, text) => {
    setContent((c) => {
      const next = JSON.parse(JSON.stringify(c));
      next.sections[sectionIdx].paragraphs[paraIdx] = text;
      return next;
    });
  }, []);

  const addParagraph = useCallback((sectionIdx) => {
    setContent((c) => {
      const next = JSON.parse(JSON.stringify(c));
      next.sections[sectionIdx].paragraphs.push("");
      return next;
    });
  }, []);

  const removeParagraph = useCallback((sectionIdx, paraIdx) => {
    setContent((c) => {
      const next = JSON.parse(JSON.stringify(c));
      if (next.sections[sectionIdx].paragraphs.length <= 1) return c;
      next.sections[sectionIdx].paragraphs.splice(paraIdx, 1);
      return next;
    });
  }, []);

  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mb-6 flex justify-end">
          {editing ? (
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Done
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Edit section
            </button>
          )}
        </div>
        <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-none">
          {editing ? (
            <>
              <TextInput
                className="text-base font-semibold text-indigo-600"
                value={content.heading}
                onChange={(e) => setContent((c) => ({ ...c, heading: e.target.value }))}
                aria-label="Eyebrow heading"
              />
              <TextInput
                className="mt-2 text-3xl font-bold text-gray-900 sm:text-4xl"
                value={content.subheading}
                onChange={(e) => setContent((c) => ({ ...c, subheading: e.target.value }))}
                aria-label="Subheading"
              />
              <div className="mt-10 grid max-w-xl grid-cols-1 gap-8 lg:max-w-none lg:grid-cols-2">
                {content.sections.map((section, sIdx) => (
                  <div key={sIdx} className="space-y-4 rounded-lg border border-gray-200 p-4">
                    {section.paragraphs.map((para, pIdx) => (
                      <div key={pIdx}>
                        <Textarea
                          rows={4}
                          value={para}
                          onChange={(e) => setParagraph(sIdx, pIdx, e.target.value)}
                          aria-label={`Column ${sIdx + 1} paragraph ${pIdx + 1}`}
                        />
                        <button
                          type="button"
                          onClick={() => removeParagraph(sIdx, pIdx)}
                          className="mt-1 text-xs text-red-600 hover:underline"
                        >
                          Remove paragraph
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addParagraph(sIdx)}
                      className="text-sm text-indigo-600 hover:underline"
                    >
                      + Add paragraph in this column
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-4">
                <TextInput
                  className="max-w-xs"
                  value={content.button.text}
                  onChange={(e) =>
                    setContent((c) => ({ ...c, button: { ...c.button, text: e.target.value } }))
                  }
                  placeholder="Button text"
                  aria-label="Button text"
                />
                <TextInput
                  className="max-w-md flex-1"
                  value={content.button.href}
                  onChange={(e) =>
                    setContent((c) => ({ ...c, button: { ...c.button, href: e.target.value } }))
                  }
                  placeholder="Button URL"
                  aria-label="Button URL"
                />
              </div>
            </>
          ) : (
            <>
              <TextInput
                renderMode="display"
                as="p"
                className="text-base font-semibold leading-7 text-indigo-600"
                value={content.heading}
              />
              <TextInput
                renderMode="display"
                as="h1"
                className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl"
                value={content.subheading}
              />
              <div className="mt-10 grid max-w-xl grid-cols-1 gap-8 text-base leading-7 text-gray-700 lg:max-w-none lg:grid-cols-2">
                {content.sections.map((section, idx) => (
                  <div key={idx}>
                    {section.paragraphs.map((paragraph, pidx) => (
                      <Textarea
                        key={pidx}
                        renderMode="display"
                        as="p"
                        className={pidx > 0 ? "mt-8" : ""}
                        value={paragraph}
                        emptyDisplay="…"
                      />
                    ))}
                  </div>
                ))}
              </div>
              <div className="mt-10 flex">
                <a
                  href={content.button.href}
                  className="rounded-md bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  <TextInput renderMode="display" as="span" value={content.button.text} />
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
