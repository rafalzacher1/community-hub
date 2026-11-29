import React, { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router";
import Button from "../../../components/ui/Button";
import { Select, CheckboxGroup } from "../../../components/ui/Input";

type RegistrationFieldRow = {
  key: string;
  label: string;
  type: string;
  required: boolean;
  placeholder: string;
};

type MembershipOption = {
  id?: number;
  name: string;
  slug?: string;
  description?: string | null;
  periodMonths?: number | null;
  renewalMode?: "rolling" | "fixed_date";
  fixedRenewalMonthDay?: string | null;
  graceDays?: number;
  requiresApproval?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
  count?: number;
  registrationFields?: unknown[];
};

type ApiErrorBody = { error?: string };

type MembershipTypeFormProps = {
  mode?: "create" | "edit";
  membershipOptions?: MembershipOption[];
  onSaved?: () => void | Promise<void>;
};

function classNames(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

const TABS = [
  { key: "details", name: "Details" },
  { key: "lifecycle", name: "Lifecycle" },
  { key: "permissions", name: "Permissions" },
  { key: "registration", name: "Registration fields" },
];

const REGISTRATION_FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "email", label: "Email" },
  { value: "textarea", label: "Text area" },
  { value: "date", label: "Date" },
  { value: "url", label: "URL" },
];

/** Suggested keys that map to user columns or custom storage. */
/** Demo presets — full custom registration editor ships in M5. */
const PRESET_FIELD_KEYS = ["about", "photo", "website"];

function emptyRegistrationRow(): RegistrationFieldRow {
  return {
    key: "",
    label: "",
    type: "text",
    required: false,
    placeholder: "",
  };
}

function normalizeRegistrationRows(rows?: unknown[]): RegistrationFieldRow[] {
  return (rows || [])
    .map((r) => {
      const o = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
      return {
        key: typeof o.key === "string" ? o.key.trim() : "",
        label: typeof o.label === "string" ? o.label.trim() : "",
        type: typeof o.type === "string" ? o.type : "text",
        required: Boolean(o.required),
        placeholder: typeof o.placeholder === "string" ? o.placeholder : "",
      };
    })
    .filter((r) => r.key.length > 0);
}

const PERMISSION_OPTIONS = [
  { value: "dashboard", label: "Access dashboard" },
  { value: "users", label: "Manage users and contacts" },
  { value: "mail", label: "Manage mail" },
  { value: "pages", label: "Manage pages" },
  { value: "navigation", label: "Manage navigation" },
];

function formatMembershipTypeLabel(raw: string) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export default function MembershipTypeForm({ mode = "create", membershipOptions = [], onSaved }: MembershipTypeFormProps) {
  const navigate = useNavigate();
  const isEdit = mode === "edit";
  const [currentTab, setCurrentTab] = useState("details");
  /** Membership type selected in dropdown (rename "from" name in DB). */
  const [selectedFromList, setSelectedFromList] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [slug, setSlug] = useState("");
  const [periodMonths, setPeriodMonths] = useState<string>("");
  const [lifetime, setLifetime] = useState(true);
  const [renewalMode, setRenewalMode] = useState<"rolling" | "fixed_date">("rolling");
  const [fixedRenewalMonthDay, setFixedRenewalMonthDay] = useState("");
  const [graceDays, setGraceDays] = useState("7");
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [sortOrder, setSortOrder] = useState("0");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [registrationFieldRows, setRegistrationFieldRows] = useState<RegistrationFieldRow[]>(() => [
    emptyRegistrationRow(),
  ]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const resetForm = () => {
    setSelectedFromList("");
    setName("");
    setDescription("");
    setSlug("");
    setPeriodMonths("");
    setLifetime(true);
    setRenewalMode("rolling");
    setFixedRenewalMonthDay("");
    setGraceDays("7");
    setRequiresApproval(false);
    setIsPublic(true);
    setSortOrder("0");
    setSelectedPermissions([]);
    setRegistrationFieldRows([emptyRegistrationRow()]);
    setCurrentTab("details");
    setFormError("");
  };

  const handleMembershipSelect = (value: string) => {
    setFormError("");
    if (!value) {
      resetForm();
      return;
    }
    setSelectedFromList(value);
    setName(formatMembershipTypeLabel(value));
    setDescription("");
    setSelectedPermissions([]);
    const opt = membershipOptions.find((m) => m.name === value);
    if (opt) {
      setSlug(opt.slug ?? "");
      setDescription(opt.description ?? "");
      const pm = opt.periodMonths;
      setLifetime(pm == null);
      setPeriodMonths(pm != null ? String(pm) : "");
      setRenewalMode(opt.renewalMode ?? "rolling");
      setFixedRenewalMonthDay(opt.fixedRenewalMonthDay ?? "");
      setGraceDays(String(opt.graceDays ?? 7));
      setRequiresApproval(Boolean(opt.requiresApproval));
      setIsPublic(opt.isPublic !== false);
      setSortOrder(String(opt.sortOrder ?? 0));
    }
    const defs = opt?.registrationFields;
    if (Array.isArray(defs) && defs.length > 0) {
      setRegistrationFieldRows(
        defs.map((d) => {
          const o = d && typeof d === "object" ? (d as Record<string, unknown>) : {};
          return {
            key: typeof o.key === "string" ? o.key : "",
            label: typeof o.label === "string" ? o.label : "",
            type: typeof o.type === "string" ? o.type : "text",
            required: Boolean(o.required),
            placeholder: typeof o.placeholder === "string" ? o.placeholder : "",
          };
        }),
      );
    } else {
      setRegistrationFieldRows([emptyRegistrationRow()]);
    }
  };

  const handleCancel = () => {
    resetForm();
    navigate("/dashboard/users");
  };

  const handleSave = async (e?: FormEvent) => {
    if (e?.preventDefault) e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (isEdit && !selectedFromList) return;
    setSaving(true);
    setFormError("");
    const lifecyclePayload = {
      slug: slug.trim() || undefined,
      periodMonths: lifetime ? null : Number.parseInt(periodMonths, 10) || 0,
      renewalMode,
      fixedRenewalMonthDay: renewalMode === "fixed_date" ? fixedRenewalMonthDay.trim() || null : null,
      graceDays: Number.parseInt(graceDays, 10) || 0,
      requiresApproval,
      isPublic,
      sortOrder: Number.parseInt(sortOrder, 10) || 0,
    };
    try {
      if (isEdit) {
        const opt = membershipOptions.find((m) => m.name === selectedFromList || m.name === trimmed);
        if (opt?.id) {
          const resUpdate = await fetch("/api/memberships", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "updateType",
              id: opt.id,
              name: trimmed,
              description: description.trim() || undefined,
              permissions: selectedPermissions,
              registrationFields: normalizeRegistrationRows(registrationFieldRows),
              ...lifecyclePayload,
            }),
          });
          const dataUpdate = (await resUpdate.json().catch(() => ({}))) as ApiErrorBody;
          if (!resUpdate.ok) {
            setFormError(dataUpdate.error || "Failed to save membership type");
            return;
          }
        }
        if (trimmed !== selectedFromList) {
          const res = await fetch("/api/memberships", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "rename",
              oldName: selectedFromList,
              newName: trimmed,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as ApiErrorBody;
          if (!res.ok) {
            setFormError(data.error || "Failed to rename membership type");
            return;
          }
          setSelectedFromList(trimmed);
        }
        const fieldsPayload = normalizeRegistrationRows(registrationFieldRows);
        const resFields = await fetch("/api/memberships", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "setRegistrationFields",
            name: trimmed,
            registrationFields: fieldsPayload,
          }),
        });
        const dataFields = (await resFields.json().catch(() => ({}))) as ApiErrorBody;
        if (!resFields.ok) {
          setFormError(dataFields.error || "Failed to save registration fields");
          return;
        }
        navigate("/dashboard/memberships", {
          replace: true,
          state: {
            membershipType: {
              name: trimmed,
              description: description.trim() || undefined,
              permissions: selectedPermissions,
            },
          },
        });
        if (typeof onSaved === "function") await Promise.resolve(onSaved());
        return;
      }

      const fieldsPayload = normalizeRegistrationRows(registrationFieldRows);
      const res = await fetch("/api/memberships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: trimmed,
          description: description.trim() || undefined,
          permissions: selectedPermissions,
          registrationFields: fieldsPayload.length > 0 ? fieldsPayload : undefined,
          ...lifecyclePayload,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as ApiErrorBody;
      if (!res.ok) {
        setFormError(data.error || "Failed to create membership type");
        return;
      }
      navigate("/dashboard/memberships?new", { replace: true });
      if (typeof onSaved === "function") await Promise.resolve(onSaved());
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const canSave = () => {
    const t = name.trim();
    if (!t) return false;
    if (isEdit && !selectedFromList) return false;
    return true;
  };

  const title = isEdit ? "Edit membership type" : "Create membership type";

  return (
    <div className="membership-type-form">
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
          <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>

          <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between sm:gap-x-6 lg:gap-x-8">
            {isEdit ? (
              <div className="min-w-0 w-full max-w-xl sm:flex-1">
                <label htmlFor="membership-type-select" className="block text-sm font-medium text-gray-900">
                  Membership type
                </label>
                <select
                  id="membership-type-select"
                  value={selectedFromList}
                  onChange={(e) => handleMembershipSelect(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">— Select a membership type —</option>
                  {membershipOptions.map((m) => (
                    <option key={m.name} value={m.name}>
                      {formatMembershipTypeLabel(m.name)}
                    </option>
                  ))}
                </select>
                {membershipOptions.length === 0 && (
                  <p className="mt-2 text-sm text-gray-500">
                    No membership types yet.{" "}
                    <a href="/dashboard/memberships?new" className="font-medium text-indigo-600 hover:text-indigo-500">
                      Create one
                    </a>
                    .
                  </p>
                )}
              </div>
            ) : (
              <div className="min-w-0 flex-1" aria-hidden="true" />
            )}

            <div className="flex shrink-0 items-center gap-x-4 sm:gap-x-6 sm:justify-end">
              <Button type="button" variant="secondary" onClick={handleCancel} disabled={saving}>
                Cancel
              </Button>
              <Button type="button" variant="primary" onClick={handleSave} disabled={saving || !canSave()}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        {formError && (
          <div
            className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            role="alert"
          >
            {formError}
          </div>
        )}
        <div>
          <div className="sm:hidden">
            <Select
              id="tabs"
              name="tabs"
              value={currentTab}
              onChange={(e) => setCurrentTab(e.target.value)}
              options={TABS.map((t) => ({ value: t.key, label: t.name }))}
            />
          </div>
          <div className="hidden sm:block">
            <nav aria-label="Tabs" className="isolate flex divide-x divide-gray-200 rounded-lg shadow">
              {TABS.map((tab, tabIdx) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCurrentTab(tab.key)}
                  aria-current={currentTab === tab.key ? "page" : undefined}
                  className={classNames(
                    currentTab === tab.key ? "text-gray-900" : "text-gray-500 hover:text-gray-700",
                    tabIdx === 0 ? "rounded-l-lg" : "",
                    tabIdx === TABS.length - 1 ? "rounded-r-lg" : "",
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

          {currentTab === "details" && (
            <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
                <h2 className="text-sm font-medium text-gray-900">Details</h2>
                <p className="mt-0.5 text-sm text-gray-500">
                  Name and display label for this membership type.
                </p>
              </div>
              <div className="space-y-6 px-4 py-6 sm:px-6">
                <div>
                  <label htmlFor="membership-name" className="block text-sm font-medium text-gray-900">
                    Name
                  </label>
                  <input
                    id="membership-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Partners"
                    disabled={isEdit && !selectedFromList}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-500"
                  />
                </div>
                <div>
                  <label htmlFor="membership-description" className="block text-sm font-medium text-gray-900">
                    Description <span className="text-gray-500 font-normal">(optional)</span>
                  </label>
                  <textarea
                    id="membership-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. External partners and collaborators"
                    rows={4}
                    disabled={isEdit && !selectedFromList}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-500"
                  />
                </div>
              </div>
            </div>
          )}

          {currentTab === "lifecycle" && (
            <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
                <h2 className="text-sm font-medium text-gray-900">Lifecycle</h2>
                <p className="mt-0.5 text-sm text-gray-500">
                  Renewal rules, grace period, and signup visibility. Pricing is managed in a later
                  milestone (read-only for now).
                </p>
              </div>
              <div className="space-y-6 px-4 py-6 sm:px-6">
                <div>
                  <label htmlFor="membership-slug" className="block text-sm font-medium text-gray-900">
                    Slug
                  </label>
                  <input
                    id="membership-slug"
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="e.g. community"
                    disabled={isEdit && !selectedFromList}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-50 disabled:text-gray-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="lifetime"
                    type="checkbox"
                    checked={lifetime}
                    onChange={(e) => setLifetime(e.target.checked)}
                    disabled={isEdit && !selectedFromList}
                  />
                  <label htmlFor="lifetime" className="text-sm text-gray-900">
                    Lifetime (no expiry)
                  </label>
                </div>
                {!lifetime && (
                  <>
                    <div>
                      <label htmlFor="period-months" className="block text-sm font-medium text-gray-900">
                        Period (months)
                      </label>
                      <input
                        id="period-months"
                        type="number"
                        min={1}
                        value={periodMonths}
                        onChange={(e) => setPeriodMonths(e.target.value)}
                        className="mt-1 block w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm"
                        disabled={isEdit && !selectedFromList}
                      />
                    </div>
                    <div>
                      <label htmlFor="renewal-mode" className="block text-sm font-medium text-gray-900">
                        Renewal mode
                      </label>
                      <select
                        id="renewal-mode"
                        value={renewalMode}
                        onChange={(e) =>
                          setRenewalMode(e.target.value === "fixed_date" ? "fixed_date" : "rolling")
                        }
                        disabled={isEdit && !selectedFromList}
                        className="mt-1 block w-full max-w-md rounded-md border border-gray-300 px-3 py-2 text-sm"
                      >
                        <option value="rolling">Rolling (from period start)</option>
                        <option value="fixed_date">Fixed calendar date (MM-DD)</option>
                      </select>
                    </div>
                    {renewalMode === "fixed_date" && (
                      <div>
                        <label htmlFor="fixed-md" className="block text-sm font-medium text-gray-900">
                          Fixed renewal (MM-DD, UTC)
                        </label>
                        <input
                          id="fixed-md"
                          type="text"
                          placeholder="06-15"
                          value={fixedRenewalMonthDay}
                          onChange={(e) => setFixedRenewalMonthDay(e.target.value)}
                          className="mt-1 block w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm"
                          disabled={isEdit && !selectedFromList}
                        />
                      </div>
                    )}
                  </>
                )}
                <div>
                  <label htmlFor="grace-days" className="block text-sm font-medium text-gray-900">
                    Grace days after expiry
                  </label>
                  <input
                    id="grace-days"
                    type="number"
                    min={0}
                    value={graceDays}
                    onChange={(e) => setGraceDays(e.target.value)}
                    className="mt-1 block w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm"
                    disabled={isEdit && !selectedFromList}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-2 text-sm text-gray-900">
                    <input
                      type="checkbox"
                      checked={requiresApproval}
                      onChange={(e) => setRequiresApproval(e.target.checked)}
                      disabled={isEdit && !selectedFromList}
                    />
                    Requires admin approval
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-900">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      disabled={isEdit && !selectedFromList}
                    />
                    Public on registration page
                  </label>
                </div>
                <div>
                  <label htmlFor="sort-order" className="block text-sm font-medium text-gray-900">
                    Sort order
                  </label>
                  <input
                    id="sort-order"
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="mt-1 block w-full max-w-xs rounded-md border border-gray-300 px-3 py-2 text-sm"
                    disabled={isEdit && !selectedFromList}
                  />
                </div>
                <p className="text-sm text-gray-500">
                  Price (minor units / currency): not configured in this milestone — remains null in
                  the database.
                </p>
              </div>
            </div>
          )}

          {currentTab === "permissions" && (
            <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
                <h2 className="text-sm font-medium text-gray-900">Permissions</h2>
                <p className="mt-0.5 text-sm text-gray-500">
                  Choose which actions this membership type can perform.
                </p>
              </div>
              <div className="px-4 py-6 sm:px-6">
                <fieldset disabled={isEdit && !selectedFromList} className="min-w-0 border-0 p-0 m-0">
                  <CheckboxGroup
                    label=""
                    value={selectedPermissions}
                    onChange={setSelectedPermissions}
                    options={PERMISSION_OPTIONS}
                  />
                </fieldset>
              </div>
            </div>
          )}

          {currentTab === "registration" && (
            <div className="mt-6 rounded-lg border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-200 bg-gray-50/50 px-4 py-3 sm:px-6">
                <h2 className="text-sm font-medium text-gray-900">Registration fields</h2>
                <p className="mt-0.5 text-sm text-gray-500">
                  Define inputs shown on public signup for this membership type. Known keys (e.g. firstName,
                  lastName) map to profile columns; other keys are stored as custom data. Leave empty to use the
                  default long/short registration forms. Account email and password are always collected separately.
                </p>
              </div>
              <div className="space-y-4 px-4 py-6 sm:px-6">
                <fieldset disabled={isEdit && !selectedFromList} className="min-w-0 space-y-4 border-0 p-0 m-0">
                  {registrationFieldRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-3 rounded-md border border-gray-100 bg-gray-50/50 p-3 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-gray-700">Key</label>
                        <input
                          type="text"
                          list="preset-registration-keys"
                          value={row.key}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRegistrationFieldRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, key: v } : r)),
                            );
                          }}
                          placeholder="e.g. firstName"
                          className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-medium text-gray-700">Label</label>
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRegistrationFieldRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, label: v } : r)),
                            );
                          }}
                          placeholder="Shown on form"
                          className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-gray-700">Type</label>
                        <select
                          value={row.type}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRegistrationFieldRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, type: v } : r)),
                            );
                          }}
                          className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                        >
                          {REGISTRATION_FIELD_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-medium text-gray-700">Placeholder</label>
                        <input
                          type="text"
                          value={row.placeholder}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRegistrationFieldRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, placeholder: v } : r)),
                            );
                          }}
                          className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                        <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                          <input
                            type="checkbox"
                            checked={row.required}
                            onChange={(e) => {
                              const v = e.target.checked;
                              setRegistrationFieldRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, required: v } : r)),
                              );
                            }}
                          />
                          Required
                        </label>
                        <button
                          type="button"
                          className="text-sm font-medium text-red-600 hover:text-red-500"
                          onClick={() =>
                            setRegistrationFieldRows((prev) =>
                              prev.length > 1 ? prev.filter((_, i) => i !== idx) : [emptyRegistrationRow()],
                            )
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <datalist id="preset-registration-keys">
                    {PRESET_FIELD_KEYS.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
                    onClick={() => setRegistrationFieldRows((prev) => [...prev, emptyRegistrationRow()])}
                  >
                    + Add field
                  </button>
                </fieldset>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
