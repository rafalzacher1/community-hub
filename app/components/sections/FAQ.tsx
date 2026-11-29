// @ts-nocheck
import React, { useState, useCallback } from "react";
import { TextInput, Textarea } from "../ui/Input";

const initialFaqs = [
  {
    id: "1",
    question: "What's the best thing about Switzerland?",
    answer:
      "I don't know, but the flag is a big plus. Lorem ipsum dolor sit amet consectetur adipisicing elit. Quas cupiditate laboriosam fugiat.",
  },
];

function emptyFaq() {
  return {
    id: `faq-${Date.now()}`,
    question: "",
    answer: "",
  };
}

export default function FAQ() {
  const [intro, setIntro] = useState(
    "Have a different question and can't find the answer you're looking for? Reach out to our support team by sending us an email and we'll get back to you as soon as we can."
  );
  const [faqs, setFaqs] = useState(initialFaqs);
  const [editingId, setEditingId] = useState(/** @type {string | null} */ (null));
  const [editingIntro, setEditingIntro] = useState(false);

  const updateFaq = useCallback((id, patch) => {
    setFaqs((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }, []);

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-7xl px-6 py-16 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold leading-10 tracking-tight text-gray-900">
            Frequently asked questions
          </h2>
          {editingIntro ? (
            <div className="mt-6 space-y-3">
              <Textarea rows={4} className="text-base text-gray-600" value={intro} onChange={(e) => setIntro(e.target.value)} aria-label="Intro text" />
              <button type="button" onClick={() => setEditingIntro(false)} className="text-sm font-semibold text-indigo-600">
                Done
              </button>
            </div>
          ) : (
            <p className="mt-6 text-base leading-7 text-gray-600">
              <Textarea renderMode="display" as="span" value={intro} />
              <button type="button" onClick={() => setEditingIntro(true)} className="mt-2 block w-full text-sm text-indigo-600 hover:underline">
                Edit intro
              </button>
            </p>
          )}
        </div>
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => {
              const f = emptyFaq();
              setFaqs((prev) => [...prev, f]);
              setEditingId(f.id);
            }}
            className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Add question
          </button>
        </div>
        <div className="mt-10">
          <dl className="space-y-16 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-16 sm:space-y-0 lg:gap-x-10">
            {faqs.map((faq) => {
              const isEditing = editingId === faq.id;
              return (
                <div key={faq.id} className="rounded-lg border border-gray-100 p-4">
                  <div className="mb-2 flex justify-end gap-2">
                    {isEditing ? (
                      <button type="button" onClick={() => setEditingId(null)} className="text-sm text-indigo-600">
                        Done
                      </button>
                    ) : (
                      <button type="button" onClick={() => setEditingId(faq.id)} className="text-sm text-indigo-600">
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setFaqs((p) => p.filter((x) => x.id !== faq.id));
                        setEditingId((e) => (e === faq.id ? null : e));
                      }}
                      className="text-sm text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                  {isEditing ? (
                    <>
                      <TextInput className="font-semibold text-gray-900" value={faq.question} onChange={(e) => updateFaq(faq.id, { question: e.target.value })} placeholder="Question" />
                      <Textarea className="mt-2 text-gray-600" rows={4} value={faq.answer} onChange={(e) => updateFaq(faq.id, { answer: e.target.value })} placeholder="Answer" />
                    </>
                  ) : (
                    <>
                      <dt className="text-base font-semibold leading-7 text-gray-900">
                        <TextInput renderMode="display" as="span" value={faq.question} emptyDisplay="Question" />
                      </dt>
                      <dd className="mt-2 text-base leading-7 text-gray-600">
                        <Textarea renderMode="display" as="p" value={faq.answer} emptyDisplay="Answer" />
                      </dd>
                    </>
                  )}
                </div>
              );
            })}
          </dl>
        </div>
      </div>
    </div>
  );
}
