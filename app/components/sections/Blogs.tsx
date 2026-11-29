import React, { useState, useCallback } from "react";
import { TextInput, Textarea } from "../ui/Input";

const initialPosts = [
  {
    id: "1",
    title: "Boost your conversion rate",
    href: "#",
    description:
      "Illo sint voluptas. Error voluptates culpa eligendi. Hic vel totam vitae illo. Non aliquid explicabo necessitatibus unde. Sed exercitationem placeat consectetur nulla deserunt vel. Iusto corrupti dicta.",
    date: "Mar 16, 2020",
    datetime: "2020-03-16",
    category: { title: "Marketing", href: "#" },
    author: {
      name: "Michael Foster",
      role: "Co-Founder / CTO",
      href: "#",
      imageUrl:
        "https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80",
    },
  },
  {
    id: "2",
    title: "Boost your conversion rate",
    href: "#",
    description:
      "Illo sint voluptas. Error voluptates culpa eligendi. Hic vel totam vitae illo. Non aliquid explicabo necessitatibus unde. Sed exercitationem placeat consectetur nulla deserunt vel. Iusto corrupti dicta.",
    date: "Mar 16, 2020",
    datetime: "2020-03-16",
    category: { title: "Marketing", href: "#" },
    author: {
      name: "Michael Foster",
      role: "Co-Founder / CTO",
      href: "#",
      imageUrl:
        "https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80",
    },
  },
  {
    id: "3",
    title: "Boost your conversion rate",
    href: "#",
    description:
      "Illo sint voluptas. Error voluptates culpa eligendi. Hic vel totam vitae illo. Non aliquid explicabo necessitatibus unde. Sed exercitationem placeat consectetur nulla deserunt vel. Iusto corrupti dicta.",
    date: "Mar 16, 2020",
    datetime: "2020-03-16",
    category: { title: "Marketing", href: "#" },
    author: {
      name: "Michael Foster",
      role: "Co-Founder / CTO",
      href: "#",
      imageUrl:
        "https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80",
    },
  },
];

type BlogPost = (typeof initialPosts)[number];

type PostUpdate = Partial<Omit<BlogPost, "category" | "author">> & {
  category?: Partial<BlogPost["category"]>;
  author?: Partial<BlogPost["author"]>;
};

function emptyPost(): BlogPost {
  const d = new Date();
  return {
    id: `new-${Date.now()}`,
    title: "",
    href: "#",
    description: "",
    date: d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }),
    datetime: d.toISOString().slice(0, 10),
    category: { title: "", href: "#" },
    author: {
      name: "",
      role: "",
      href: "#",
      imageUrl:
        "https://images.unsplash.com/photo-1519244703995-f4e0f30006d5?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80",
    },
  };
}

export default function Blogs() {
  const [posts, setPosts] = useState<BlogPost[]>(initialPosts);
  const [editingId, setEditingId] = useState<string | null>(null);

  const updatePost = useCallback((id: string, updates: PostUpdate) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const { category, author, ...rest } = updates;
        const next: BlogPost = { ...p, ...rest };
        if (category) next.category = { ...p.category, ...category };
        if (author) next.author = { ...p.author, ...author };
        return next;
      })
    );
  }, []);

  const addPost = useCallback(() => {
    const post = emptyPost();
    setPosts((prev) => [post, ...prev]);
    setEditingId(post.id);
  }, []);

  const removePost = useCallback((id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
    setEditingId((e) => (e === id ? null : e));
  }, []);

  return (
    <div className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto flex max-w-2xl flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mx-0 lg:max-w-none">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">From the blog</h2>
            <p className="mt-2 text-lg leading-8 text-gray-600">
              Learn how to grow your business with our expert advice.
            </p>
          </div>
          <button
            type="button"
            onClick={addPost}
            className="shrink-0 rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            Add post
          </button>
        </div>
        <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-x-8 gap-y-16 border-t border-gray-200 pt-10 sm:mt-16 sm:pt-16 lg:mx-0 lg:max-w-none lg:grid-cols-3">
          {posts.map((post) => {
            const isEditing = editingId === post.id;
            return (
              <article
                key={post.id}
                className="flex max-w-xl flex-col items-start justify-between rounded-lg border border-transparent p-2 transition-colors hover:border-gray-100"
              >
                <div className="flex w-full items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-4">
                    {isEditing ? (
                      <>
                        <TextInput
                          className="max-w-[10rem] text-xs"
                          value={post.date}
                          onChange={(e) => updatePost(post.id, { date: e.target.value })}
                          aria-label="Display date"
                        />
                        <TextInput
                          className="max-w-[8rem] text-xs"
                          value={post.category.title}
                          onChange={(e) =>
                            updatePost(post.id, { category: { title: e.target.value } })
                          }
                          placeholder="Category"
                          aria-label="Category"
                        />
                      </>
                    ) : (
                      <>
                        <time dateTime={post.datetime} className="text-gray-500">
                          <TextInput
                            renderMode="display"
                            as="span"
                            className="text-gray-500"
                            value={post.date}
                          />
                        </time>
                        <span className="relative z-10 rounded-full bg-gray-50 px-3 py-1.5 font-medium text-gray-600">
                          <TextInput
                            renderMode="display"
                            as="span"
                            value={post.category.title}
                            emptyDisplay="Uncategorized"
                          />
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {isEditing ? (
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded px-2 py-1 text-indigo-600 hover:bg-indigo-50"
                      >
                        Done
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingId(post.id)}
                        className="rounded px-2 py-1 text-indigo-600 hover:bg-indigo-50"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePost(post.id)}
                      className="rounded px-2 py-1 text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <div className="group relative mt-3 w-full">
                  {isEditing ? (
                    <>
                      <TextInput
                        className="font-semibold text-gray-900"
                        value={post.title}
                        onChange={(e) => updatePost(post.id, { title: e.target.value })}
                        placeholder="Title"
                        aria-label="Post title"
                      />
                      <Textarea
                        className="mt-3 text-sm leading-6 text-gray-600"
                        rows={5}
                        value={post.description}
                        onChange={(/** @type {import('react').ChangeEvent<HTMLTextAreaElement>} */ e) =>
                          updatePost(post.id, { description: e.target.value })
                        }
                        placeholder="Description"
                        aria-label="Post description"
                      />
                    </>
                  ) : (
                    <>
                      <h3 className="text-lg font-semibold leading-6 text-gray-900 group-hover:text-gray-600">
                        <a href={post.href}>
                          <span className="absolute inset-0" />
                          <TextInput
                            renderMode="display"
                            as="span"
                            className="text-lg font-semibold leading-6 text-gray-900 group-hover:text-gray-600"
                            value={post.title}
                            emptyDisplay="Untitled"
                          />
                        </a>
                      </h3>
                      <div className="mt-5 line-clamp-3 text-sm leading-6 text-gray-600">
                        <Textarea
                          renderMode="display"
                          as="p"
                          className="line-clamp-3 text-sm leading-6 text-gray-600"
                          value={post.description}
                          emptyDisplay="No description yet."
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="relative mt-8 flex w-full items-center gap-x-4">
                  <img alt="" src={post.author.imageUrl} className="h-10 w-10 rounded-full bg-gray-50" />
                  <div className="min-w-0 flex-1 text-sm leading-6">
                    {isEditing ? (
                      <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
                        <TextInput
                          className="text-sm"
                          value={post.author.name}
                          onChange={(e) =>
                            updatePost(post.id, { author: { name: e.target.value } })
                          }
                          placeholder="Author name"
                          aria-label="Author name"
                        />
                        <TextInput
                          className="text-sm"
                          value={post.author.role}
                          onChange={(e) =>
                            updatePost(post.id, { author: { role: e.target.value } })
                          }
                          placeholder="Role"
                          aria-label="Author role"
                        />
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold text-gray-900">
                          <a href={post.author.href}>
                            <span className="absolute inset-0" />
                            <TextInput
                              renderMode="display"
                              as="span"
                              className="font-semibold text-gray-900"
                              value={post.author.name}
                              emptyDisplay="Author"
                            />
                          </a>
                        </p>
                        <p className="text-gray-600">
                          <TextInput
                            renderMode="display"
                            as="span"
                            className="text-gray-600"
                            value={post.author.role}
                            emptyDisplay="Role"
                          />
                        </p>
                      </>
                    )}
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
