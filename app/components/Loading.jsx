import React from "react";

/**
 * Full height/width loading state with text centered vertically and horizontally.
 * Use as Suspense fallback or when showing loading in a content area.
 * @param {Object} props
 * @param {React.ReactNode} [props.children] - Content to show (default: "Loading...")
 * @param {boolean} [props.fullScreen] - If true, use min-h-screen for full viewport (e.g. bare layout)
 */
export default function Loading({ children = "Loading...", fullScreen = false }) {
  return (
    <div
      className={`flex w-full flex-1 items-center justify-center text-gray-500 ${
        fullScreen ? "min-h-screen bg-gray-100 text-gray-600" : "min-h-full min-h-[12rem]"
      }`}
    >
      <p className="text-current">{children}</p>
    </div>
  );
}
