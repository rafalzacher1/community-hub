import React from "react";

type LoadingProps = {
  children?: React.ReactNode;
  fullScreen?: boolean;
};

/**
 * Full height/width loading state with text centered vertically and horizontally.
 */
export default function Loading({ children = "Loading...", fullScreen = false }: LoadingProps) {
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