import React from "react";

const variantStyles = {
  primary:
    "rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
  secondary:
    "text-sm font-semibold leading-6 text-gray-900 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
  tab:
    "whitespace-nowrap border-b-2 border-transparent px-1 py-4 text-center text-sm font-medium text-gray-500 hover:border-gray-300 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
  tabActive:
    "whitespace-nowrap border-b-2 border-indigo-500 px-1 py-4 text-center text-sm font-medium text-indigo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
};

export type ButtonVariant = keyof typeof variantStyles;

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  type?: "button" | "submit" | "reset";
};

export default function Button({
  variant = "secondary",
  children,
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  const base = "inline-block cursor-pointer";
  const styles = variantStyles[variant] ?? variantStyles.secondary;
  return (
    <button
      type={type}
      className={[base, styles, className].filter(Boolean).join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}