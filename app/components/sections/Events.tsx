// @ts-nocheck
import React, { useState, useCallback } from "react";
import { TextInput, Textarea } from "../ui/Input";

const IMG =
  "https://images.unsplash.com/photo-1496128858413-b36217c2ce36?ixlib=rb-4.0.3&auto=format&fit=crop&w=3603&q=80";
const AV =
  "https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?ixlib=rb-1.2.1&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80";

function postTemplate(id) {
  return {
    id,
    title: "Boost your conversion rate",
    href: "#",
    description:
      "Illo sint voluptas. Error voluptates culpa eligendi. Hic vel totam vitae illo. Non aliquid explicabo necessitatibus unde.",
    imageUrl: IMG,
    imageAlt: "",
    date: "Mar 16, 2020",
    datetime: "2020-03-16",
    category: { title: "Marketing", href: "#" },
    author: {
      name: "Michael Foster",
      role: "Co-Founder / CTO",
      href: "#",
      imageUrl: AV,
      imageAlt: "",
    },
  };
}

const initialPosts = ["1", "2", "3"].map(postTemplate);

function emptyPost() {
  const d = new Date();
  return {
    id: `new-${Date.now()}`,
    title: "",
    href: "#",
    description: "",
    imageUrl: IMG,
    imageAlt: "",
    date: d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }),
    datetime: d.toISOString().slice(0, 10),
    category: { title: "", href: "#" },
    author: { name: "", role: "", href: "#", imageUrl: AV, imageAlt: "" },
  };
}

export default function Events() {
  const [pageTitle, setPageTitle] = useState("From the blog");
  const [pageSubtitle, setPageSubtitle] = useState(
    "Learn how to grow your business with our expert advice."
  );
  const [posts, setPosts] = useState(initialPosts);
  const [editingId, setEditingId] = useState(/** @type {string | null} */ (null));
  const [editingHeader, setEditingHeader] = useState(false);

  const updatePost = useCallback((id, updates) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...updates };
        if (updates.category) next.category = { ...p.category, ...updates.category };
        if (updates.author) next.author = { ...p.author, ...updates.author };
        return next;
      })
    );
  }, []);

  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          {editingHeader ? (
            <div className="space-y-3">
              <TextInput
                className="text-center text-3xl font-bold text-gray-900 sm:text-4xl"
                value={pageTitle}
                onChange={(e) => setPageTitle(e.target.value)}
                aria-label="Section title"
              />
              <Textarea
                rows={2}
                className="text-center text-lg text-gray-600"
                value={pageSubtitle}
                onChange={(e) => setPageSubtitle(e.target.value)}
                aria-label="Section subtitle"
              />
              <button
                type="button"
                onClick={() => setEditingHeader(false)}
                className="text-sm font-semibold text-indigo-600"
              >
                Done editing header
              </button>
            </div>
          ) : (
            <>
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                <TextInput renderMode="display" as="span" value={pageTitle} />
              </h2>
              <p className="mt-2 text-lg leading-8 text-gray-600">
                <Textarea renderMode="display" as="span" value={pageSubtitle} />
              </p>
              <button
                type="button"
                onClick={() => setEditingHeader(true)}
                className="mt-2 text-sm text-indigo-600 hover:underline"
              >
                Edit header
              </button>
            </>
          )}
        </div>
        <div className="mx-auto mt-6 flex justify-end lg:max-w-none">
          <button
            type="button"
            onClick={() => {
              const post = emptyPost();
              setPosts((p) => [post, ...p]);
              setEditingId(post.id);
            }}
            className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            Add post
          </button>
        </div>
        <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-x-8 gap-y-20 lg:mx-0 lg:max-w-none lg:grid-cols-3">
          {posts.map((post) => {
            const isEditing = editingId === post.id;
            return (
              <article key={post.id} className="flex flex-col rounded-lg border border-transparent p-2 hover:border-gray-100">
                <div className="relative w-full">
                  <img alt={post.imageAlt || ""} src={post.imageUrl} className="aspect-[16/9] w-full rounded-2xl bg-gray-100 object-cover sm:aspect-[2/1] lg:aspect-[3/2]" />
                  <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-gray-900/10" />
                  {isEditing && (
                    <div className="absolute bottom-2 left-2 right-2 rounded-md bg-white/95 p-2 shadow">
                      <TextInput className="text-xs" value={post.imageUrl} onChange={(e) => updatePost(post.id, { imageUrl: e.target.value })} placeholder="Image URL" aria-label="Image URL" />
                    </div>
                  )}
                </div>
                <div className="max-w-xl">
                  <div className="mt-8 flex w-full flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-4">
                      {isEditing ? (
                        <>
                          <TextInput className="max-w-[10rem] text-xs" value={post.date} onChange={(e) => updatePost(post.id, { date: e.target.value })} aria-label="Date" />
                          <TextInput className="max-w-[8rem] text-xs" value={post.category.title} onChange={(e) => updatePost(post.id, { category: { title: e.target.value } })} placeholder="Category" />
                        </>
                      ) : (
                        <>
                          <time dateTime={post.datetime} className="text-gray-500">
                            <TextInput renderMode="display" as="span" value={post.date} />
                          </time>
                          <span className="rounded-full bg-gray-50 px-3 py-1.5 font-medium text-gray-600">
                            <TextInput renderMode="display" as="span" value={post.category.title} emptyDisplay="Category" />
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex gap-1">
                      {isEditing ? (
                        <button type="button" onClick={() => setEditingId(null)} className="text-indigo-600">Done</button>
                      ) : (
                        <button type="button" onClick={() => setEditingId(post.id)} className="text-indigo-600">Edit</button>
                      )}
                      <button type="button" onClick={() => { setPosts((p) => p.filter((x) => x.id !== post.id)); setEditingId((e) => (e === post.id ? null : e)); }} className="text-red-600">Remove</button>
                    </div>
                  </div>
                  <div className="group relative mt-3">
                    {isEditing ? (
                      <>
                        <TextInput className="font-semibold" value={post.title} onChange={(e) => updatePost(post.id, { title: e.target.value })} placeholder="Title" />
                        <Textarea className="mt-3 text-sm text-gray-600" rows={4} value={post.description} onChange={(e) => updatePost(post.id, { description: e.target.value })} />
                      </>
                    ) : (
                      <>
                        <h3 className="text-lg font-semibold leading-6 text-gray-900 group-hover:text-gray-600">
                          <a href={post.href}>
                            <span className="absolute inset-0" />
                            <TextInput renderMode="display" as="span" className="text-lg font-semibold text-gray-900" value={post.title} emptyDisplay="Untitled" />
                          </a>
                        </h3>
                        <div className="mt-5 line-clamp-3 text-sm leading-6 text-gray-600">
                          <Textarea renderMode="display" as="p" className="line-clamp-3 text-sm text-gray-600" value={post.description} />
                        </div>
                      </>
                    )}
                  </div>
                  <div className="relative mt-8 flex items-center gap-x-4">
                    <img alt={post.author.imageAlt || ""} src={post.author.imageUrl} className="h-10 w-10 rounded-full bg-gray-100" />
                    <div className="min-w-0 flex-1 text-sm">
                      {isEditing ? (
                        <div className="space-y-2">
                          <TextInput value={post.author.name} onChange={(e) => updatePost(post.id, { author: { name: e.target.value } })} placeholder="Author" />
                          <TextInput value={post.author.role} onChange={(e) => updatePost(post.id, { author: { role: e.target.value } })} placeholder="Role" />
                          <TextInput className="text-xs" value={post.author.imageUrl} onChange={(e) => updatePost(post.id, { author: { imageUrl: e.target.value } })} placeholder="Avatar URL" />
                        </div>
                      ) : (
                        <>
                          <p className="font-semibold text-gray-900">
                            <a href={post.author.href}>
                              <span className="absolute inset-0" />
                              <TextInput renderMode="display" as="span" value={post.author.name} />
                            </a>
                          </p>
                          <p className="text-gray-600">
                            <TextInput renderMode="display" as="span" value={post.author.role} />
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
