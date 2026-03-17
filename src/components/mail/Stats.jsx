import React, { useState } from 'react';

import {
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
} from '@headlessui/react'

import {
  EllipsisVerticalIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/react/20/solid'

const tabs = [
  { key: 'content', name: 'Content' },
  { key: 'recipients', name: 'Recipients' },
  { key: 'schedule', name: 'Schedule' },
];

const MEMBERSHIP_TYPES = [
  { key: 'member', label: 'Member' },
  { key: 'branch', label: 'Branch' },
  { key: 'alumni', label: 'Alumni & Friends' },
];

const SCHEDULE_INTERVALS = [
  { key: 'daily', label: 'Daily' },
  { key: 'every_2_days', label: 'Every 2 days' },
  { key: 'every_3_days', label: 'Every 3 days' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'every_2_weeks', label: 'Every 2 weeks' },
  { key: 'monthly', label: 'Monthly' },
];

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

// Calendar helpers for "Schedule for later"
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function getMonthGrid(year, month) {
  const first = new Date(year, month, 1)
  const last = new Date(year, month + 1, 0)
  const startPad = first.getDay()
  const daysInMonth = last.getDate()
  const grid = []
  // Leading empty cells
  for (let i = 0; i < startPad; i++) {
    const d = new Date(year, month, 1 - (startPad - i))
    grid.push({ date: d, currentMonth: false, day: d.getDate() })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    grid.push({ date: new Date(year, month, d), currentMonth: true, day: d })
  }
  const remaining = 42 - grid.length
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(year, month, daysInMonth + i)
    grid.push({ date: d, currentMonth: false, day: d.getDate() })
  }
  return grid
}

function isPast(date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d < today
}

function dateToYMD(d) {
  if (!d) return ''
  const x = new Date(d)
  const y = x.getFullYear()
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default function MailCreate() {
  const [currentTab, setCurrentTab] = useState('content');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyType, setBodyType] = useState('plain'); // 'plain' | 'html'
  const [bodyPlain, setBodyPlain] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [recipientTypes, setRecipientTypes] = useState(['member', 'branch', 'alumni']); // which membership types receive this mail
  const [scheduleMode, setScheduleMode] = useState('now'); // 'now' | 'once' | 'recurring'
  const [scheduledDate, setScheduledDate] = useState(''); // for 'once': YYYY-MM-DD
  const [scheduledTime, setScheduledTime] = useState('09:00'); // for 'once': HH:mm
  const [calendarView, setCalendarView] = useState(() => {
    const n = new Date()
    return { year: n.getFullYear(), month: n.getMonth() }
  })
  const [interval, setInterval] = useState('daily'); // for 'recurring': daily, every_2_days, weekly, etc.
  const [recurringTime, setRecurringTime] = useState('09:00'); // time of day for recurring (HH:mm)

  const scheduledAt = scheduleMode === 'once' && scheduledDate && scheduledTime ? `${scheduledDate}T${scheduledTime}` : ''

  const toggleRecipientType = (key) => {
    setRecipientTypes((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };
  const selectAllRecipients = () => setRecipientTypes(MEMBERSHIP_TYPES.map((t) => t.key));
  const deselectAllRecipients = () => setRecipientTypes([]);

  const handleGoBack = () => {
    window.history.back();
  };

  return (
    <main>
      <header className="relative isolate pt-16">
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute left-16 top-full -mt-16 transform-gpu opacity-50 blur-3xl xl:left-1/2 xl:-ml-80">
            <div
              style={{
                clipPath:
                  'polygon(100% 38.5%, 82.6% 100%, 60.2% 37.7%, 52.4% 32.1%, 47.5% 41.8%, 45.2% 65.6%, 27.5% 23.4%, 0.1% 35.3%, 17.9% 0%, 27.7% 23.4%, 76.2% 2.5%, 74.2% 56%, 100% 38.5%)',
              }}
              className="aspect-[1154/678] w-[72.125rem] bg-gradient-to-br from-[#FF80B5] to-[#9089FC]"
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-px bg-gray-900/5" />
        </div>

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-x-8 lg:mx-0 lg:max-w-none">
            <div className="flex items-center gap-x-6">
              <h1>
                <div className="text-sm leading-6 text-gray-500">
                  Add a title
                </div>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Mail title"
                  className="mt-1 block w-full border border-gray-300 rounded-md p-2"
                />
              </h1>
            </div>
            <div className="flex items-center gap-x-4 sm:gap-x-6">
              <div>
                <button onClick={handleGoBack} type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                  Cancel
                </button>
              </div>

              <div>
                <button onClick type="button" className="hidden text-sm font-semibold leading-6 text-gray-900 sm:block">
                  Save
                </button>
              </div>

              <button
                onClick
                className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Process
              </button>

              <Menu as="div" className="relative sm:hidden">
                <MenuButton className="-m-3 block p-3">
                  <span className="sr-only">More</span>
                  <EllipsisVerticalIcon aria-hidden="true" className="h-5 w-5 text-gray-500" />
                </MenuButton>

                <MenuItems
                  transition
                  className="absolute right-0 z-10 mt-0.5 w-32 origin-top-right rounded-md bg-white py-2 shadow-lg ring-1 ring-gray-900/5 transition focus:outline-none data-[closed]:scale-95 data-[closed]:transform data-[closed]:opacity-0 data-[enter]:duration-100 data-[leave]:duration-75 data-[enter]:ease-out data-[leave]:ease-in"
                >
                  <MenuItem>
                    <button
                      type="button"
                      className="block w-full px-3 py-1 text-left text-sm leading-6 text-gray-900 data-[focus]:bg-gray-50"
                    >
                      Save
                    </button>
                  </MenuItem>
                </MenuItems>
              </Menu>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div>
          <div className="sm:hidden">
            <label htmlFor="tabs" className="sr-only">
              Select a tab
            </label>
            <select
              id="tabs"
              name="tabs"
              value={currentTab}
              onChange={(e) => setCurrentTab(e.target.value)}
              className="block w-full rounded-md border-gray-300 focus:border-indigo-500 focus:ring-indigo-500"
            >
              {tabs.map((tab) => (
                <option key={tab.key} value={tab.key}>{tab.name}</option>
              ))}
            </select>
          </div>
          <div className="hidden sm:block">
            <nav aria-label="Tabs" className="isolate flex divide-x divide-gray-200 rounded-lg shadow">
              {tabs.map((tab, tabIdx) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCurrentTab(tab.key)}
                  aria-current={currentTab === tab.key ? 'page' : undefined}
                  className={classNames(
                    currentTab === tab.key ? 'text-gray-900' : 'text-gray-500 hover:text-gray-700',
                    tabIdx === 0 ? 'rounded-l-lg' : '',
                    tabIdx === tabs.length - 1 ? 'rounded-r-lg' : '',
                    'group relative min-w-0 flex-1 overflow-hidden bg-white px-4 py-4 text-center text-sm font-medium hover:bg-gray-50 focus:z-10',
                  )}
                >
                  <span>{tab.name}</span>
                  <span
                    aria-hidden="true"
                    className={classNames(
                      currentTab === tab.key ? 'bg-indigo-500' : 'bg-transparent',
                      'absolute inset-x-0 bottom-0 h-0.5',
                    )}
                  />
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Content tab: build mail body */}
        {currentTab === 'content' && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
              <h2 className="text-sm font-medium text-gray-900">Mail content</h2>
              <p className="mt-0.5 text-sm text-gray-500">Subject and body for this mail.</p>
            </div>
            <div className="space-y-6 px-4 py-6 sm:px-6">
              <div>
                <label htmlFor="mail-subject" className="block text-sm font-medium text-gray-900">
                  Subject line
                </label>
                <input
                  id="mail-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Monthly newsletter – March 2025"
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-900">
                    Body
                  </label>
                  <div className="flex gap-4">
                    <label className="inline-flex items-center gap-2 text-sm text-gray-600">
                      <input
                        type="radio"
                        name="bodyType"
                        checked={bodyType === 'plain'}
                        onChange={() => setBodyType('plain')}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Plain text
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm text-gray-600">
                      <input
                        type="radio"
                        name="bodyType"
                        checked={bodyType === 'html'}
                        onChange={() => setBodyType('html')}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      HTML
                    </label>
                  </div>
                </div>
                {bodyType === 'plain' ? (
                  <textarea
                    value={bodyPlain}
                    onChange={(e) => setBodyPlain(e.target.value)}
                    placeholder="Write your email body here. Line breaks will be preserved."
                    rows={14}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  />
                ) : (
                  <textarea
                    value={bodyHtml}
                    onChange={(e) => setBodyHtml(e.target.value)}
                    placeholder="Paste or write HTML for the email body, e.g. <p>Hello...</p>"
                    rows={14}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Recipients tab: membership types */}
        {currentTab === 'recipients' && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
              <h2 className="text-sm font-medium text-gray-900">Recipients by membership type</h2>
              <p className="mt-0.5 text-sm text-gray-500">Choose which membership types will receive this mail.</p>
            </div>
            <div className="px-4 py-6 sm:px-6">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <button
                  type="button"
                  onClick={selectAllRecipients}
                  className="text-indigo-600 hover:text-indigo-500 font-medium"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={deselectAllRecipients}
                  className="text-indigo-600 hover:text-indigo-500 font-medium"
                >
                  Deselect all
                </button>
              </div>
              <fieldset className="mt-4">
                <legend className="sr-only">Membership types</legend>
                <div className="space-y-3">
                  {MEMBERSHIP_TYPES.map((type) => (
                    <label
                      key={type.key}
                      className="flex items-center gap-3 rounded-md border border-gray-200 bg-white px-4 py-3 hover:bg-gray-50 cursor-pointer has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50/50"
                    >
                      <input
                        type="checkbox"
                        checked={recipientTypes.includes(type.key)}
                        onChange={() => toggleRecipientType(type.key)}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm font-medium text-gray-900">{type.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {recipientTypes.length > 0 && (
                <p className="mt-4 text-sm text-gray-500">
                  Sending to: {recipientTypes.map((k) => MEMBERSHIP_TYPES.find((t) => t.key === k)?.label).filter(Boolean).join(', ')}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Schedule tab: when to send */}
        {currentTab === 'schedule' && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
              <h2 className="text-sm font-medium text-gray-900">When to send</h2>
              <p className="mt-0.5 text-sm text-gray-500">Send now, once at a specific time, or on a recurring interval.</p>
            </div>
            <div className="px-4 py-6 sm:px-6">
              <fieldset>
                <legend className="sr-only">Send option</legend>
                <div className="space-y-4">
                  <label className="flex cursor-pointer items-start gap-3 rounded-md border border-gray-200 bg-white px-4 py-3 hover:bg-gray-50 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50/50">
                    <input
                      type="radio"
                      name="scheduleOption"
                      checked={scheduleMode === 'now'}
                      onChange={() => setScheduleMode('now')}
                      className="mt-1 h-4 w-4 border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="block text-sm font-medium text-gray-900">Send now</span>
                      <span className="block text-sm text-gray-500">Send this mail as soon as you process it.</span>
                    </div>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-md border border-gray-200 bg-white px-4 py-3 hover:bg-gray-50 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50/50">
                    <input
                      type="radio"
                      name="scheduleOption"
                      checked={scheduleMode === 'once'}
                      onChange={() => setScheduleMode('once')}
                      className="mt-1 h-4 w-4 border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex-1">
                      <span className="block text-sm font-medium text-gray-900">Schedule for later</span>
                      <span className="block text-sm text-gray-500">Send once at a specific date and time.</span>
                      {scheduleMode === 'once' && (() => {
                        const secondMonth = calendarView.month === 11 ? { year: calendarView.year + 1, month: 0 } : { year: calendarView.year, month: calendarView.month + 1 }
                        const renderCalendar = (year, month) => (
                          <>
                            <div className="flex justify-center border-b border-gray-100 pb-3">
                              <span className="text-sm font-semibold text-gray-900">{MONTHS[month]} {year}</span>
                            </div>
                            <div className="mt-2 grid grid-cols-7 gap-0.5">
                              {DAYS.map((day) => (
                                <div key={day} className="py-1 text-center text-xs font-medium text-gray-500">{day}</div>
                              ))}
                              {getMonthGrid(year, month).map((cell, i) => {
                                const ymd = dateToYMD(cell.date)
                                const selected = scheduledDate === ymd
                                const past = isPast(cell.date)
                                const isWeekend = cell.date.getDay() === 0 || cell.date.getDay() === 6
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    disabled={past}
                                    onClick={() => !past && setScheduledDate(ymd)}
                                    className={classNames(
                                      'rounded-lg py-2 text-sm transition-colors',
                                      !cell.currentMonth && 'text-gray-300',
                                      cell.currentMonth && !past && 'text-gray-900 hover:bg-indigo-50',
                                      past && cell.currentMonth && 'cursor-not-allowed text-gray-300',
                                      selected && 'bg-indigo-600 font-medium text-white hover:bg-indigo-700',
                                      isWeekend && cell.currentMonth && !selected && !past && 'text-gray-500'
                                    )}
                                  >
                                    {cell.day}
                                  </button>
                                )
                              })}
                            </div>
                          </>
                        )
                        return (
                          <div className="mt-4 w-full">
                            <div className="flex justify-between items-center mb-3">
                              <button
                                type="button"
                                onClick={() => setCalendarView((v) => (v.month === 0 ? { year: v.year - 1, month: 11 } : { ...v, month: v.month - 1 }))}
                                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              >
                                <ChevronLeftIcon className="h-5 w-5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setCalendarView((v) => (v.month === 11 ? { year: v.year + 1, month: 0 } : { ...v, month: v.month + 1 }))}
                                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                              >
                                <ChevronRightIcon className="h-5 w-5" />
                              </button>
                            </div>
                            <div className="flex flex-col md:flex-row gap-4 w-full">
                              <div className="flex-1 min-w-0 flex flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                                {renderCalendar(calendarView.year, calendarView.month)}
                              </div>
                              <div className="hidden md:flex flex-1 min-w-0 flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                                {renderCalendar(secondMonth.year, secondMonth.month)}
                              </div>
                            </div>
                            <div className="mt-4 flex flex-wrap items-end justify-center gap-3 pt-3 w-full">
                              <div>
                                <label htmlFor="once-time" className="block text-sm font-medium text-gray-700 mb-1 text-center">Time of day</label>
                                <input
                                  id="once-time"
                                  type="time"
                                  value={scheduledTime}
                                  onChange={(e) => setScheduledTime(e.target.value)}
                                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                              {scheduledDate && (
                                <button
                                  type="button"
                                  onClick={() => setScheduledDate('')}
                                  className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                                >
                                  Clear date
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-md border border-gray-200 bg-white px-4 py-3 hover:bg-gray-50 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50/50">
                    <input
                      type="radio"
                      name="scheduleOption"
                      checked={scheduleMode === 'recurring'}
                      onChange={() => setScheduleMode('recurring')}
                      className="mt-1 h-4 w-4 border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex-1">
                      <span className="block text-sm font-medium text-gray-900">Send on a schedule</span>
                      <span className="block text-sm text-gray-500">Send this mail repeatedly at an interval (e.g. daily, weekly).</span>
                      {scheduleMode === 'recurring' && (
                        <div className="mt-4 w-full">
                          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                              <div className="flex-1 min-w-0">
                                <label htmlFor="schedule-interval" className="block text-sm font-medium text-gray-700 mb-1">Interval</label>
                                <select
                                  id="schedule-interval"
                                  value={interval}
                                  onChange={(e) => setInterval(e.target.value)}
                                  className="block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                                >
                                  {SCHEDULE_INTERVALS.map((opt) => (
                                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="flex-1 min-w-0 sm:max-w-[10rem]">
                                <label htmlFor="schedule-time" className="block text-sm font-medium text-gray-700 mb-1">Time of day</label>
                                <input
                                  id="schedule-time"
                                  type="time"
                                  value={recurringTime}
                                  onChange={(e) => setRecurringTime(e.target.value)}
                                  className="block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </label>
                </div>
              </fieldset>
              {scheduleMode === 'once' && scheduledAt && (
                <p className="mt-4 text-sm text-gray-500">
                  Scheduled for: {new Date(scheduledAt).toLocaleString()}
                </p>
              )}
              {scheduleMode === 'recurring' && (
                <p className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-800">
                  <span>Sending {SCHEDULE_INTERVALS.find((i) => i.key === interval)?.label?.toLowerCase()} at {recurringTime}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
