import React from "react";
import type { ElementType, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { ChevronDownIcon } from "@heroicons/react/20/solid";

const fieldLabelClass = "block text-sm font-sans font-medium text-gray-900";

const inputBase =
  "block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-normal font-sans text-gray-900 shadow-sm transition-colors " +
  "placeholder:text-gray-500 " +
  "focus:border-indigo-500 focus:bg-indigo-50/50 focus:outline-none focus:ring-0";

type TextInputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  renderMode?: "input" | "display";
  emptyDisplay?: string;
  as?: ElementType;
};

export function TextInput(props: TextInputProps) {
  const {
    label,
    id,
    className = "",
    renderMode = "input",
    emptyDisplay = "—",
    as: DisplayTag = "div",
    value,
    ...rest
  } = props;
  const inputId = id || (typeof rest.name === "string" ? rest.name : undefined);
  if (renderMode === "display") {
    const val = value;
    const hasValue = val != null && String(val).trim() !== "";
    const displayClass = [label ? "mt-1" : "", className].filter(Boolean).join(" ");
    const inner = hasValue ? (
      val
    ) : (
      <span className="text-gray-400">{emptyDisplay}</span>
    );
    if (!label) {
      return (
        <DisplayTag className={displayClass || undefined}>{inner}</DisplayTag>
      );
    }
    return (
      <div>
        <span className={fieldLabelClass}>{label}</span>
        <DisplayTag className={displayClass || undefined}>{inner}</DisplayTag>
      </div>
    );
  }
  return (
    <div>
      {label && (
        <label htmlFor={inputId} className={fieldLabelClass}>
          {label}
        </label>
      )}
      <input
        type="text"
        id={inputId}
        className={["mt-1", inputBase, className].filter(Boolean).join(" ")}
        value={value}
        {...rest}
      />
    </div>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  renderMode?: "input" | "display";
  emptyDisplay?: string;
  as?: ElementType;
};

export function Textarea(props: TextareaProps) {
  const {
    label,
    id,
    rows = 4,
    className = "",
    renderMode = "input",
    emptyDisplay = "—",
    as: DisplayTag = "p",
    value,
    ...rest
  } = props;
  const inputId = id || (typeof rest.name === "string" ? rest.name : undefined);
  if (renderMode === "display") {
    const val = value;
    const hasValue = val != null && String(val).trim() !== "";
    const displayClass = [label ? "mt-1" : "", "whitespace-pre-wrap", className]
      .filter(Boolean)
      .join(" ");
    const inner = hasValue ? (
      val
    ) : (
      <span className="text-gray-400">{emptyDisplay}</span>
    );
    if (!label) {
      return (
        <DisplayTag className={displayClass || undefined}>{inner}</DisplayTag>
      );
    }
    return (
      <div>
        <span className={fieldLabelClass}>{label}</span>
        <DisplayTag className={displayClass || undefined}>{inner}</DisplayTag>
      </div>
    );
  }
  return (
    <div>
      {label && (
        <label htmlFor={inputId} className={fieldLabelClass}>
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        rows={rows}
        className={["mt-1", inputBase, className].filter(Boolean).join(" ")}
        value={value}
        {...rest}
      />
    </div>
  );
}

type TimeInputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  labelAlign?: "left" | "center";
};

export function TimeInput({ label, id, labelAlign = "left", className = "", ...props }: TimeInputProps) {
  const inputId = id || (typeof props.name === "string" ? props.name : undefined);
  const labelClass =
    labelAlign === "center"
      ? `${fieldLabelClass} mb-1 text-center`
      : `${fieldLabelClass} mb-1`;
  return (
    <div>
      {label && (
        <label htmlFor={inputId} className={labelClass}>
          {label}
        </label>
      )}
      <input
        type="time"
        id={inputId}
        className={[inputBase, className].filter(Boolean).join(" ")}
        {...props}
      />
    </div>
  );
}

const selectFieldBase =
  "block w-full min-w-0 rounded-md border border-gray-300 bg-white py-2 pl-3 pr-11 text-sm font-normal font-sans text-gray-900 shadow-sm transition-colors " +
  "cursor-pointer appearance-none " +
  "focus:border-indigo-500 focus:bg-indigo-50/50 focus:outline-none focus:ring-0 " +
  "disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500";

type SelectOption = string | { value: string; label: string };

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  options?: SelectOption[];
};

export function Select(props: SelectProps) {
  const { label, id, options = [], className = "", ...rest } = props;
  const inputId = id || (typeof rest.name === "string" ? rest.name : undefined);
  const optionList = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt } : opt
  );
  return (
    <div>
      {label && (
        <label htmlFor={inputId} className={`${fieldLabelClass} mb-1`}>
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={inputId}
          className={[selectFieldBase, className].filter(Boolean).join(" ")}
          {...rest}
        >
          {optionList.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <span
          className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4 text-gray-500"
          aria-hidden
        >
          <ChevronDownIcon className="h-5 w-5 shrink-0" />
        </span>
      </div>
    </div>
  );
}

const choiceCardLayout =
  "flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 transition-colors";

function choiceCardClass(checked: boolean) {
  return [
    choiceCardLayout,
    checked
      ? "border-indigo-500 bg-indigo-50/50"
      : "border-gray-300 bg-white hover:bg-gray-50",
  ].join(" ");
}

type RadioOption = { value: string; label: string; description?: string | null };

type RadioGroupProps = {
  label?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options?: (string | RadioOption)[];
  className?: string;
  legendVisible?: boolean;
};

export function RadioGroup({
  label,
  name,
  value,
  onChange,
  options = [],
  className = "",
  legendVisible = false,
}: RadioGroupProps) {
  const optionList = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt, description: null } : { ...opt, description: opt.description ?? null }
  );
  return (
    <fieldset className={["min-w-0 border-0 p-0 m-0", className].filter(Boolean).join(" ")}>
      {label && legendVisible && <legend className={`${fieldLabelClass} mb-1`}>{label}</legend>}
      {label && !legendVisible && <legend className="sr-only">{label}</legend>}
      <div className="space-y-3">
        {optionList.map((opt) => {
          const checked = value === opt.value;
          return (
            <label
              key={opt.value}
              className={choiceCardClass(checked)}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={checked}
                onChange={() => onChange(opt.value)}
                className="mt-0.5 h-4 w-4 shrink-0 border-gray-300 text-indigo-600 accent-indigo-600 focus:outline-none focus:ring-0 focus:ring-offset-0"
              />
              <div className="min-w-0 flex-1 font-sans text-sm font-normal text-gray-900">
                <span className="block">{opt.label}</span>
                {opt.description != null && opt.description !== "" && (
                  <span className="mt-0.5 block text-sm font-normal text-gray-500">{opt.description}</span>
                )}
              </div>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

type CheckboxOption = { value: string; label: string };

type CheckboxGroupProps = {
  label?: string;
  value?: string[];
  onChange: (value: string[]) => void;
  options?: (string | CheckboxOption)[];
  className?: string;
};

export function CheckboxGroup({ label, value = [], onChange, options = [], className = "" }: CheckboxGroupProps) {
  const optionList = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt } : opt
  );
  const toggle = (optValue: string) => {
    const next = value.includes(optValue)
      ? value.filter((v) => v !== optValue)
      : [...value, optValue];
    onChange(next);
  };
  const aria = label && String(label).trim() ? { "aria-label": String(label).trim() } : {};
  return (
    <div className={className} role="group" {...aria}>
      <div className="space-y-3">
        {optionList.map((opt) => {
          const checked = value.includes(opt.value);
          return (
            <label key={opt.value} className={choiceCardClass(checked)}>
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggle(opt.value)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-indigo-600 accent-indigo-600 focus:outline-none focus:ring-0 focus:ring-offset-0"
              />
              <div className="min-w-0 flex-1 font-sans text-sm font-normal text-gray-900">
                <span className="block">{opt.label}</span>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}