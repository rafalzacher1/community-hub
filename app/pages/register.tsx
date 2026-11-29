import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/register";
import type { MembershipWithRegistrationFields } from "../lib/db.server";
import type { RegistrationFieldDef } from "../lib/membership-registration-fields";
import { getMembershipsWithRegistrationFields } from "../lib/db.server";
import { allowPublicContent } from "../lib/auth.server";
import { listPublicMembershipTypes } from "../lib/membership/signup.server";
import { siteConfig } from "../config/site";

const inputClass =
  "block w-full rounded-md border-0 py-1.5 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6";
const labelClass = "block text-sm font-medium leading-6 text-gray-900";

/** URL ?plan= slugs → canonical membership names in DB (see db.resolveMembershipId). */
const PLAN_SLUG_TO_NAME: Record<string, string> = {
  member: "Member",
  branch: "Branch",
  alumni: "Alumni & Friends",
};

function planQueryToMembershipName(plan: string | null): string {
  if (!plan) return "";
  const p = plan.trim().toLowerCase();
  return PLAN_SLUG_TO_NAME[p] ?? plan.trim();
}

export function meta() {
  return [{ title: siteConfig.registration.title }];
}

export type PublicMembershipOption = MembershipWithRegistrationFields & {
  typeId: number;
  requiresApproval: boolean;
};

export async function loader({ context }: Route.LoaderArgs) {
  allowPublicContent("auth_account_recovery");
  const db = context.cloudflare?.env?.DB;
  if (!db) return { memberships: [] as PublicMembershipOption[] };
  const publicTypes = await listPublicMembershipTypes(db);
  const all = await getMembershipsWithRegistrationFields(db);
  const memberships: PublicMembershipOption[] = publicTypes.map((t) => {
    const meta = all.find((m) => m.name === t.name);
    return {
      name: t.name,
      count: meta?.count ?? 0,
      typeId: t.id,
      requiresApproval: t.requiresApproval,
      registrationFields: meta?.registrationFields ?? [],
    };
  });
  return { memberships };
}

type FormState = {
  membership: string;
  firstName: string;
  lastName: string;
  password: string;
  email: string;
};

const initialForm: FormState = {
  membership: "",
  firstName: "",
  lastName: "",
  password: "",
  email: "",
};

/** Shown in the fixed "Account" block; also omitted from the per–type field list to avoid duplicates. */
const BASE_REGISTRATION_KEYS = new Set(["email", "password", "firstName", "lastName"]);

function DynamicFieldInput({
  field,
  value,
  onChange,
}: {
  field: RegistrationFieldDef;
  value: string;
  onChange: (v: string) => void;
}) {
  const id = `reg-field-${field.key}`;
  const cls = `mt-2 ${inputClass}`;
  if (field.type === "textarea") {
    return (
      <textarea
        id={id}
        name={field.key}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        placeholder={field.placeholder}
        required={field.required}
        autoComplete="off"
        className={cls}
      />
    );
  }
  const type =
    field.type === "email" ? "email" : field.type === "date" ? "date" : field.type === "url" ? "url" : "text";
  return (
    <input
      id={id}
      name={field.key}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder}
      required={field.required}
      autoComplete={field.type === "email" ? "email" : "off"}
      className={cls}
    />
  );
}

export default function RegisterPage({ loaderData }: Route.ComponentProps) {
  const memberships = useMemo(
    () =>
      (Array.isArray(loaderData?.memberships) ? loaderData.memberships : []) as PublicMembershipOption[],
    [loaderData?.memberships],
  );

  const [formData, setFormData] = useState<FormState>(initialForm);
  const [dynamicValues, setDynamicValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    const plan = params.get("plan");
    const name = planQueryToMembershipName(plan);
    if (name) {
      setFormData((prev) => ({ ...prev, membership: name }));
    }
  }, []);

  const selectedMeta = useMemo(
    () => memberships.find((m) => m.name === formData.membership),
    [memberships, formData.membership],
  );
  const customSchema = Boolean(selectedMeta?.registrationFields?.length);

  const additionalRegistrationFields = useMemo(
    () =>
      (selectedMeta?.registrationFields ?? []).filter((field) => !BASE_REGISTRATION_KEYS.has(field.key)),
    [selectedMeta]
  );

  useEffect(() => {
    setDynamicValues({});
  }, [formData.membership]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    const selected = memberships.find((m) => m.name === formData.membership);
    const payload: Record<string, string | number> = {
      ...formData,
      ...dynamicValues,
      membershipTypeId: selected?.typeId ?? 0,
    };
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(data.message ?? "Registration failed");
        return;
      }
      setMessage(data.message ?? "Check your email for a verification link.");
    } catch {
      setError("An error occurred. Please try again.");
    }
  };

  const membershipSelected = Boolean(formData.membership);

  return (
    <>
      <div className="mx-auto max-w-7xl bg-white px-4 pt-24 sm:px-6 sm:pt-32 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="flex items-center justify-center pb-8 text-xl font-semibold text-gray-900">
            {siteConfig.registration.title}
          </h1>
          <p className="pb-4">{siteConfig.registration.intro}</p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl bg-white px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <form onSubmit={handleSubmit}>
            <div className="my-12 flex items-center justify-center border-y border-gray-900/10 py-8 sm:py-16">
              <div className="mx-auto w-full max-w-xl">
                <label htmlFor="membership" className={labelClass}>
                  Membership type
                </label>
                <select
                  id="membership"
                  name="membership"
                  className="mt-2 block w-full rounded-md border-0 py-1.5 pl-3 pr-10 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-indigo-600 sm:text-sm sm:leading-6"
                  value={formData.membership}
                  onChange={handleChange}
                >
                  <option value="" disabled>
                    Please select a membership type
                  </option>
                  {memberships.length > 0 ? (
                    memberships.map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.name}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="Member">Member</option>
                      <option value="Branch">Branch</option>
                      <option value="Alumni & Friends">Alumni & Friends</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {membershipSelected && (
              <div className="space-y-10 border-b border-gray-900/10 pb-12">
                <div>
                  <h2 className="text-base font-semibold leading-7 text-gray-900">Account</h2>
                  <p className="mt-1 text-sm leading-6 text-gray-600">
                    Required for every membership type.
                  </p>
                  <div className="mt-6 grid max-w-2xl grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-6">
                    <div className="sm:col-span-3">
                      <label htmlFor="firstName" className={labelClass}>
                        First name <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        id="firstName"
                        name="firstName"
                        value={formData.firstName}
                        onChange={handleChange}
                        required
                        autoComplete="given-name"
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="lastName" className={labelClass}>
                        Last name <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        id="lastName"
                        name="lastName"
                        value={formData.lastName}
                        onChange={handleChange}
                        required
                        autoComplete="family-name"
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <label htmlFor="email" className={labelClass}>
                        Email address <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                        autoComplete="email"
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>
                    <div className="sm:col-span-6">
                      <label htmlFor="password" className={labelClass}>
                        Password <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="password"
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                        autoComplete="new-password"
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>
                  </div>
                </div>

                {additionalRegistrationFields.length > 0 && (
                  <div>
                    <h2 className="text-base font-semibold leading-7 text-gray-900">
                      Additional details for {selectedMeta?.name ?? "this type"}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-gray-600">
                      Fields configured for this membership type.
                    </p>
                    <div className="mt-6 grid max-w-2xl grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-6">
                      {additionalRegistrationFields.map((field) => (
                        <div key={field.key} className="sm:col-span-6">
                          <label htmlFor={`reg-field-${field.key}`} className={labelClass}>
                            {field.label || field.key}
                            {field.required ? (
                              <>
                                {" "}
                                <span className="text-red-600">*</span>
                              </>
                            ) : null}
                          </label>
                          <DynamicFieldInput
                            field={field}
                            value={dynamicValues[field.key] ?? ""}
                            onChange={(v) => setDynamicValues((prev) => ({ ...prev, [field.key]: v }))}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {membershipSelected && (
              <div className="mt-6 flex items-center justify-end gap-x-6">
                <button
                  type="submit"
                  className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Save
                </button>
              </div>
            )}
          </form>

          {message && <p className="mt-4 text-green-600">{message}</p>}
          {error && <p className="mt-4 text-red-600">{error}</p>}

          <p className="mt-10 text-center text-sm text-gray-500">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold leading-6 text-indigo-600 hover:text-indigo-500">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
