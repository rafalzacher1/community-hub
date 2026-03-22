import React from "react";
import { Switch } from "@headlessui/react";

/**
 * Toggle switch (slider) component.
 * @param {{ checked: boolean, onChange: (checked: boolean) => void, label?: string, showStateLabel?: boolean, activeLabel?: string, inactiveLabel?: string, className?: string }} props
 * - showStateLabel: when true, shows "Active"/"Inactive" (or custom labels) next to the switch
 * - activeLabel / inactiveLabel: optional custom text when showStateLabel is true
 */
export default function Toggle({
  checked,
  onChange,
  label,
  showStateLabel = false,
  activeLabel = "Active",
  inactiveLabel = "Inactive",
  className = "",
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <Switch
        checked={checked}
        onChange={onChange}
        className={`group relative inline-flex h-5 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 ${className}`}
      >
        {label && <span className="sr-only">{label}</span>}
        <span aria-hidden="true" className="pointer-events-none absolute h-full w-full rounded-md bg-white" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute mx-auto h-4 w-9 rounded-full bg-gray-200 transition-colors duration-200 ease-in-out group-data-[checked]:bg-indigo-600"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 inline-block h-5 w-5 transform rounded-full border border-gray-200 bg-white shadow ring-0 transition-transform duration-200 ease-in-out group-data-[checked]:translate-x-5"
        />
      </Switch>
      {showStateLabel && (
        <span
          className="text-sm font-medium text-gray-700 min-w-[4rem]"
          aria-live="polite"
        >
          {checked ? activeLabel : inactiveLabel}
        </span>
      )}
    </div>
  );
}
