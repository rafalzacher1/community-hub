import { useEffect, useState } from "react";
import { useFetcher, useNavigate } from "react-router";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/20/solid";
import Button from "../../../components/ui/Button";
import Modal from "../../../components/ui/Modal";
import { TextInput, Textarea, Select, CheckboxGroup, RadioGroup, TimeInput } from "../../../components/ui/Input";

type LooseInputProps = Record<string, unknown>;

const CREATE_TABS = [
  { key: "content", name: "Content" },
  { key: "recipients", name: "Recipients" },
  { key: "schedule", name: "Schedule" },
];

const MEMBERSHIP_TYPES = [
  { key: "member", label: "Member" },
  { key: "branch", label: "Branch" },
  { key: "alumni", label: "Alumni & Friends" },
];

const SCHEDULE_INTERVALS = [
  { key: "daily", label: "Daily" },
  { key: "every_2_days", label: "Every 2 days" },
  { key: "every_3_days", label: "Every 3 days" },
  { key: "weekly", label: "Weekly" },
  { key: "every_2_weeks", label: "Every 2 weeks" },
  { key: "monthly", label: "Monthly" },
];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function classNames(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

function getMonthGrid(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startPad = first.getDay();
  const daysInMonth = last.getDate();
  const grid: { date: Date; currentMonth: boolean; day: number }[] = [];
  for (let i = 0; i < startPad; i++) {
    const d = new Date(year, month, 1 - (startPad - i));
    grid.push({ date: d, currentMonth: false, day: d.getDate() });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    grid.push({ date: new Date(year, month, d), currentMonth: true, day: d });
  }
  const remaining = 42 - grid.length;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(year, month, daysInMonth + i);
    grid.push({ date: d, currentMonth: false, day: d.getDate() });
  }
  return grid;
}

function isPast(date: Date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}

function dateToYMD(d: Date | string) {
  if (!d) return "";
  const x = new Date(d);
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function MailCreateForm() {
  const [currentTab, setCurrentTab] = useState("content");
  /** Display title, slug source, and email subject (single field). */
  const [title, setTitle] = useState("");
  const [bodyType, setBodyType] = useState<"plain" | "html">("plain");
  const [bodyPlain, setBodyPlain] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [recipientTypes, setRecipientTypes] = useState(["member", "branch", "alumni"]);
  const [scheduleMode, setScheduleMode] = useState("now");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [calendarView, setCalendarView] = useState(() => {
    const n = new Date();
    return { year: n.getFullYear(), month: n.getMonth() };
  });
  const [scheduleInterval, setScheduleInterval] = useState("daily");
  const [recurringTime, setRecurringTime] = useState("09:00");
  const [saveError, setSaveError] = useState("");
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const saving = fetcher.state !== "idle";
  const canSave =
    title.trim() !== "" && (bodyType === "plain" ? bodyPlain.trim() !== "" : bodyHtml.trim() !== "");

  const scheduledAt =
    scheduleMode === "once" && scheduledDate && scheduledTime
      ? `${scheduledDate}T${scheduledTime}`
      : "";

  const selectAllRecipients = () => setRecipientTypes(MEMBERSHIP_TYPES.map((t) => t.key));
  const deselectAllRecipients = () => setRecipientTypes([]);

  const handleGoBack = () => window.history.back();

  const handleSave = () => {
    setSaveError("");
    const trimmedTitle = title.trim();
    const payload: Record<string, unknown> = {
      title: trimmedTitle || "Untitled",
      subject: trimmedTitle || "Untitled",
      bodyType,
      bodyPlain,
      bodyHtml,
      recipientTypes,
      scheduleMode,
      status: "active",
    };
    if (scheduleMode === "once" && scheduledAt) payload.scheduledAt = scheduledAt;
    if (scheduleMode === "recurring") {
      payload.interval = scheduleInterval;
      payload.recurringTime = recurringTime;
    }
    fetcher.submit(payload as never, {
      method: "POST",
      action: "/api/mail",
      encType: "application/json",
    });
  };

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || typeof fetcher.data !== "object") return;
    const data = fetcher.data as { error?: string; slug?: string; message?: string };
    if ("error" in data) {
      setSaveError(data.error || "Failed to save mail");
      return;
    }
    if (data.slug != null || data.message) {
      navigate("/dashboard/mail");
    }
  }, [fetcher.state, fetcher.data, navigate]);

  const secondMonth =
    calendarView.month === 11
      ? { year: calendarView.year + 1, month: 0 }
      : { year: calendarView.year, month: calendarView.month + 1 };

  const renderCalendar = (year: number, month: number) => (
    <>
      <div className="flex justify-center border-b border-gray-100 pb-3">
        <span className="text-sm font-semibold text-gray-900">
          {MONTHS[month]} {year}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-0.5">
        {DAYS.map((day) => (
          <div key={day} className="py-1 text-center text-xs font-medium text-gray-500">
            {day}
          </div>
        ))}
        {getMonthGrid(year, month).map((cell, i) => {
          const ymd = dateToYMD(cell.date);
          const selected = scheduledDate === ymd;
          const past = isPast(cell.date);
          const isWeekend = cell.date.getDay() === 0 || cell.date.getDay() === 6;
          return (
            <button
              key={i}
              type="button"
              disabled={past}
              onClick={() => !past && setScheduledDate(ymd)}
              className={classNames(
                "rounded-lg py-2 text-sm transition-colors",
                !cell.currentMonth && "text-gray-300",
                cell.currentMonth && !past && "text-gray-900 hover:bg-indigo-50",
                past && cell.currentMonth && "cursor-not-allowed text-gray-300",
                selected && "bg-indigo-600 font-medium text-white hover:bg-indigo-700",
                isWeekend && cell.currentMonth && !selected && !past && "text-gray-500"
              )}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <main>
      <header className="relative isolate pt-16">
        <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute left-16 top-full -mt-16 transform-gpu opacity-50 blur-3xl xl:left-1/2 xl:-ml-80">
            <div
              style={{
                clipPath:
                  "polygon(100% 38.5%, 82.6% 100%, 60.2% 37.7%, 52.4% 32.1%, 47.5% 41.8%, 45.2% 65.6%, 27.5% 23.4%, 0.1% 35.3%, 17.9% 0%, 27.7% 23.4%, 76.2% 2.5%, 74.2% 56%, 100% 38.5%)",
              }}
              className="aspect-[1154/678] w-[72.125rem] bg-gradient-to-br from-[#FF80B5] to-[#9089FC]"
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-px bg-gray-900/5" />
        </div>
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Modal
            open={!!saveError}
            onClose={() => setSaveError("")}
            title="Error"
            message={saveError}
          />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <h1 className="text-2xl font-semibold text-gray-900">Create mail</h1>
            <div className="flex shrink-0 items-center gap-x-4 sm:gap-x-6">
              <Button type="button" variant="secondary" onClick={handleGoBack} disabled={saving}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={handleSave}
                disabled={saving || !canSave}
              >
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div>
            <div className="sm:hidden">
            <Select
              {...({
                id: "tabs",
                name: "tabs",
                value: currentTab,
                onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setCurrentTab(e.target.value),
              } as LooseInputProps)}
              options={CREATE_TABS.map((tab) => ({ value: tab.key, label: tab.name }))}
            />
          </div>
          <div className="hidden sm:block">
            <nav aria-label="Tabs" className="isolate flex divide-x divide-gray-200 rounded-lg shadow">
              {CREATE_TABS.map((tab, tabIdx) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCurrentTab(tab.key)}
                  aria-current={currentTab === tab.key ? "page" : undefined}
                  className={classNames(
                    currentTab === tab.key ? "text-gray-900" : "text-gray-500 hover:text-gray-700",
                    tabIdx === 0 ? "rounded-l-lg" : "",
                    tabIdx === CREATE_TABS.length - 1 ? "rounded-r-lg" : "",
                    "group relative min-w-0 flex-1 overflow-hidden bg-white px-4 py-4 text-center text-sm font-medium hover:bg-gray-50 focus:z-10"
                  )}
                >
                  <span>{tab.name}</span>
                  <span
                    aria-hidden="true"
                    className={classNames(
                      currentTab === tab.key ? "bg-indigo-500" : "bg-transparent",
                      "absolute inset-x-0 bottom-0 h-0.5"
                    )}
                  />
                </button>
              ))}
            </nav>
          </div>
        </div>

        {currentTab === "content" && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
              <h2 className="text-sm font-medium font-sans text-gray-900">Mail content</h2>
              <p className="mt-0.5 text-sm font-normal font-sans text-gray-500">
                Subject and body for this mail (subject is also used as the mail title).
              </p>
            </div>
            <div className="flex flex-col gap-5 px-4 py-6 sm:px-6">
              <TextInput
                {...({
                  label: "Subject line",
                  value: title,
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value),
                  placeholder: "e.g. Monthly newsletter – March 2025",
                  className: "w-full min-w-0",
                } as LooseInputProps)}
              />
              <RadioGroup
                legendVisible
                label="Body type"
                name="bodyType"
                value={bodyType}
                onChange={(v) => setBodyType(v as "plain" | "html")}
                options={[
                  { value: "plain", label: "Plain text" },
                  { value: "html", label: "HTML" },
                ]}
              />
              {bodyType === "plain" ? (
                <Textarea
                  {...({
                    label: "Body",
                    value: bodyPlain,
                    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setBodyPlain(e.target.value),
                    placeholder: "Write your email body here. Line breaks will be preserved.",
                  } as LooseInputProps)}
                  rows={14}
                  className="w-full min-w-0"
                />
              ) : (
                <Textarea
                  {...({
                    label: "Body",
                    value: bodyHtml,
                    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setBodyHtml(e.target.value),
                    placeholder: "Paste or write HTML for the email body, e.g. <p>Hello...</p>",
                  } as LooseInputProps)}
                  rows={14}
                  className="w-full min-w-0"
                />
              )}
            </div>
          </div>
        )}

        {currentTab === "recipients" && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
              <h2 className="text-sm font-medium font-sans text-gray-900">Recipients by membership type</h2>
              <p className="mt-0.5 text-sm font-normal font-sans text-gray-500">
                Choose which membership types will receive this mail.
              </p>
            </div>
            <div className="flex flex-col gap-5 px-4 py-6 sm:px-6">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-sans font-normal">
                <button
                  type="button"
                  onClick={selectAllRecipients}
                  className="text-indigo-600 hover:text-indigo-500"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={deselectAllRecipients}
                  className="text-indigo-600 hover:text-indigo-500"
                >
                  Deselect all
                </button>
              </div>
              <CheckboxGroup
                label="Membership types"
                value={recipientTypes}
                onChange={setRecipientTypes}
                options={MEMBERSHIP_TYPES.map((t) => ({ value: t.key, label: t.label }))}
              />
              {recipientTypes.length > 0 && (
                <p className="text-sm font-normal font-sans text-gray-500">
                  Sending to:{" "}
                  {recipientTypes
                    .map((k) => MEMBERSHIP_TYPES.find((t) => t.key === k)?.label)
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </div>
          </div>
        )}

        {currentTab === "schedule" && (
          <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
              <h2 className="text-sm font-medium text-gray-900">When to send</h2>
              <p className="mt-0.5 text-sm text-gray-500">
                Send now, once at a specific time, or on a recurring interval.
              </p>
            </div>
            <div className="px-4 py-6 sm:px-6">
              <RadioGroup
                legendVisible
                label="Send option"
                name="scheduleOption"
                value={scheduleMode}
                onChange={setScheduleMode}
                options={[
                    {
                      value: "now",
                      label: "Send now",
                      description: "Send this mail as soon as you process it.",
                    },
                    {
                      value: "once",
                      label: "Schedule for later",
                      description: "Send once at a specific date and time.",
                    },
                    {
                      value: "recurring",
                      label: "Send on a schedule",
                      description:
                        "Send this mail repeatedly at an interval (e.g. daily, weekly).",
                    },
                  ]}
                className="mb-4"
              />

              {scheduleMode === "once" && (
                  <div className="mt-4 w-full rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <button
                        type="button"
                        onClick={() =>
                          setCalendarView((v) =>
                            v.month === 0 ? { year: v.year - 1, month: 11 } : { ...v, month: v.month - 1 }
                          )
                        }
                        className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                      >
                        <ChevronLeftIcon className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCalendarView((v) =>
                            v.month === 11 ? { year: v.year + 1, month: 0 } : { ...v, month: v.month + 1 }
                          )
                        }
                        className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                      >
                        <ChevronRightIcon className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="flex flex-col md:flex-row gap-4 w-full">
                      <div className="flex-1 min-w-0 flex flex-col">
                        {renderCalendar(calendarView.year, calendarView.month)}
                      </div>
                      <div className="hidden md:flex flex-1 min-w-0 flex flex-col">
                        {renderCalendar(secondMonth.year, secondMonth.month)}
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-end justify-center gap-3 pt-3 w-full border-t border-gray-100">
                      <TimeInput
                        {...({
                          id: "once-time",
                          value: scheduledTime,
                          onChange: (e: React.ChangeEvent<HTMLInputElement>) => setScheduledTime(e.target.value),
                        } as LooseInputProps)}
                        label="Time of day"
                        labelAlign="center"
                        className="max-w-[10rem]"
                      />
                      {scheduledDate && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setScheduledDate("")}
                        >
                          Clear date
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {scheduleMode === "recurring" && (
                  <div className="mt-4 w-full">
                    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                      <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                        <div className="flex-1 min-w-0">
                          <Select
                            {...({
                              id: "schedule-interval",
                              value: scheduleInterval,
                              onChange: (e: React.ChangeEvent<HTMLSelectElement>) =>
                                setScheduleInterval(e.target.value),
                            } as LooseInputProps)}
                            label="Interval"
                            options={SCHEDULE_INTERVALS.map((opt) => ({
                              value: opt.key,
                              label: opt.label,
                            }))}
                          />
                        </div>
                        <div className="flex-1 min-w-0 sm:max-w-[10rem]">
                          <TimeInput
                            {...({
                              id: "schedule-time",
                              value: recurringTime,
                              onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                                setRecurringTime(e.target.value),
                            } as LooseInputProps)}
                            label="Time of day"
                            className="text-left"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              {scheduleMode === "once" && scheduledAt && (
                <p className="mt-4 text-sm text-gray-500">
                  Scheduled for: {new Date(scheduledAt).toLocaleString()}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
