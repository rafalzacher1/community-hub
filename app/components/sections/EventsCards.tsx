// @ts-nocheck
import React, { useState, useCallback } from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisHorizontalIcon } from "@heroicons/react/20/solid";
import { TextInput, Select } from "../ui/Input";

const STATUS_OPTIONS = [
  { value: "Paid", label: "Paid" },
  { value: "Withdraw", label: "Withdraw" },
  { value: "Overdue", label: "Overdue" },
];

const statuses = {
  Paid: "text-green-700 bg-green-50 ring-green-600/20",
  Withdraw: "text-gray-600 bg-gray-50 ring-gray-500/10",
  Overdue: "text-red-700 bg-red-50 ring-red-600/10",
};

const initialEvents = [
  {
    id: "1",
    name: "Tuple",
    imageUrl: "https://tailwindui.com/img/logos/48x48/tuple.svg",
    lastInvoice: {
      date: "December 13, 2022",
      dateTime: "2022-12-13",
      amount: "$2,000.00",
      status: "Overdue",
    },
    link: "#",
  },
  {
    id: "2",
    name: "SavvyCal",
    imageUrl: "https://tailwindui.com/img/logos/48x48/savvycal.svg",
    lastInvoice: {
      date: "January 22, 2023",
      dateTime: "2023-01-22",
      amount: "$14,000.00",
      status: "Paid",
    },
    link: "#",
  },
  {
    id: "3",
    name: "Reform",
    imageUrl: "https://tailwindui.com/img/logos/48x48/reform.svg",
    lastInvoice: {
      date: "January 23, 2023",
      dateTime: "2023-01-23",
      amount: "$7,600.00",
      status: "Paid",
    },
    link: "#",
  },
];

function emptyEvent() {
  return {
    id: `new-${Date.now()}`,
    name: "",
    imageUrl: "https://tailwindui.com/img/logos/48x48/tuple.svg",
    lastInvoice: {
      date: "",
      dateTime: "",
      amount: "",
      status: "Paid",
    },
    link: "#",
  };
}

/** @param {string} s */
function statusClass(s) {
  if (s === "Paid" || s === "Withdraw" || s === "Overdue") return statuses[s];
  return statuses.Paid;
}

export default function EventsCards() {
  const [title, setTitle] = useState("A better workflow");
  const [events, setEvents] = useState(initialEvents);
  /** @type {[string | null, import('react').Dispatch<import('react').SetStateAction<string | null>>]} */
  const [editingId, setEditingId] = useState(/** @type {string | null} */ (null));
  const [editingTitle, setEditingTitle] = useState(false);

  const updateEvent = useCallback((/** @type {string} */ id, /** @type {Record<string, unknown>} */ patch) => {
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== id) return ev;
        const next = { ...ev, ...patch };
        const inv = patch.lastInvoice;
        if (inv && typeof inv === "object")
          next.lastInvoice = { ...ev.lastInvoice, ...inv };
        return next;
      })
    );
  }, []);

  const addEvent = useCallback(() => {
    const ev = emptyEvent();
    setEvents((prev) => [...prev, ev]);
    setEditingId(ev.id);
  }, []);

  const removeEvent = useCallback((/** @type {string} */ id) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    setEditingId((e) => (e === id ? null : e));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-24 sm:py-32 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {editingTitle ? (
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <TextInput
              className="max-w-xl text-3xl font-bold text-gray-900 sm:text-4xl"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Section title"
            />
            <button
              type="button"
              onClick={() => setEditingTitle(false)}
              className="text-sm font-semibold text-indigo-600"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              <TextInput renderMode="display" as="span" value={title} />
            </h2>
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              className="text-sm text-indigo-600 hover:underline"
            >
              Edit title
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={addEvent}
          className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Add card
        </button>
      </div>
      <ul
        role="list"
        className="mt-10 grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-3 xl:gap-x-8"
      >
        {events.map((event) => {
          const isEditing = editingId === event.id;
          const st = statusClass(event.lastInvoice.status);
          return (
            <li
              key={event.id}
              className="overflow-hidden rounded-xl border border-gray-200 shadow-sm"
            >
              <div className="flex items-center gap-x-4 border-b border-gray-900/5 bg-gray-50 p-6">
                <img
                  alt={event.name}
                  src={event.imageUrl}
                  className="h-12 w-12 flex-none rounded-lg bg-white object-cover ring-1 ring-gray-900/10"
                />
                {isEditing ? (
                  <div className="min-w-0 flex-1 space-y-2">
                    <TextInput
                      value={event.name}
                      onChange={(e) => updateEvent(event.id, { name: e.target.value })}
                      placeholder="Name"
                    />
                    <TextInput
                      className="text-xs"
                      value={event.imageUrl}
                      onChange={(e) => updateEvent(event.id, { imageUrl: e.target.value })}
                      placeholder="Logo URL"
                    />
                  </div>
                ) : (
                  <div className="text-sm font-medium leading-6 text-gray-900">
                    <TextInput renderMode="display" as="span" value={event.name} emptyDisplay="Name" />
                  </div>
                )}
                <Menu as="div" className="relative ml-auto shrink-0">
                  <MenuButton className="-m-2.5 block p-2.5 text-gray-400 hover:text-gray-500">
                    <span className="sr-only">Open options</span>
                    <EllipsisHorizontalIcon aria-hidden="true" className="h-5 w-5" />
                  </MenuButton>
                  <MenuItems
                    transition
                    className="absolute right-0 z-10 mt-0.5 w-40 origin-top-right rounded-md bg-white py-2 shadow-lg ring-1 ring-gray-900/5 transition focus:outline-none data-[closed]:scale-95 data-[closed]:transform data-[closed]:opacity-0 data-[enter]:duration-100 data-[leave]:duration-75 data-[enter]:ease-out data-[leave]:ease-in"
                  >
                    <MenuItem>
                      <a
                        href={event.link}
                        className="block px-3 py-1 text-sm text-gray-900 data-[focus]:bg-gray-50"
                      >
                        View<span className="sr-only">, {event.name}</span>
                      </a>
                    </MenuItem>
                    <MenuItem>
                      <button
                        type="button"
                        onClick={() => setEditingId(isEditing ? null : event.id)}
                        className="block w-full px-3 py-1 text-left text-sm text-gray-900 data-[focus]:bg-gray-50"
                      >
                        {isEditing ? "Done" : "Edit"}
                      </button>
                    </MenuItem>
                    <MenuItem>
                      <button
                        type="button"
                        onClick={() => removeEvent(event.id)}
                        className="block w-full px-3 py-1 text-left text-sm text-red-600 data-[focus]:bg-gray-50"
                      >
                        Remove
                      </button>
                    </MenuItem>
                  </MenuItems>
                </Menu>
              </div>
              <dl className="-my-3 divide-y divide-gray-100 px-6 py-4 text-sm leading-6">
                <div className="flex justify-between gap-x-4 py-3">
                  <dt className="text-gray-500">Last invoice</dt>
                  <dd className="text-gray-700">
                    {isEditing ? (
                      <TextInput
                        className="text-sm"
                        value={event.lastInvoice.date}
                        onChange={(e) =>
                          updateEvent(event.id, {
                            lastInvoice: { date: e.target.value },
                          })
                        }
                        aria-label="Invoice date"
                      />
                    ) : (
                      <time dateTime={event.lastInvoice.dateTime}>
                        <TextInput
                          renderMode="display"
                          as="span"
                          value={event.lastInvoice.date}
                        />
                      </time>
                    )}
                  </dd>
                </div>
                <div className="flex flex-col gap-2 py-3 sm:flex-row sm:justify-between sm:gap-x-4">
                  <dt className="text-gray-500">Amount</dt>
                  <dd className="flex flex-wrap items-start gap-x-2 gap-y-2">
                    {isEditing ? (
                      <>
                        <TextInput
                          className="max-w-[8rem]"
                          value={event.lastInvoice.amount}
                          onChange={(e) =>
                            updateEvent(event.id, {
                              lastInvoice: { amount: e.target.value },
                            })
                          }
                        />
                        <Select
                          className="max-w-[10rem]"
                          value={event.lastInvoice.status}
                          onChange={(e) =>
                            updateEvent(event.id, {
                              lastInvoice: { status: e.target.value },
                            })
                          }
                          options={STATUS_OPTIONS}
                          aria-label="Status"
                        />
                      </>
                    ) : (
                      <>
                        <div className="font-medium text-gray-900">
                          <TextInput
                            renderMode="display"
                            as="span"
                            value={event.lastInvoice.amount}
                          />
                        </div>
                        <div
                          className={[st, "rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset"]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          <TextInput
                            renderMode="display"
                            as="span"
                            value={event.lastInvoice.status}
                          />
                        </div>
                      </>
                    )}
                  </dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
