import React from "react";

interface RedPulseLogoProps {
  variant?: "light" | "dark";
  compact?: boolean;
}

export const RedPulseLogo: React.FC<RedPulseLogoProps> = ({
  variant = "dark",
  compact = false,
}) => {
  const isLight = variant === "light";

  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <div
        className={`flex items-center justify-center rounded-xl shrink-0 ${
          isLight ? "bg-crimson-600/95" : "bg-crimson-600"
        } w-9 h-9 shadow-sm`}
        aria-hidden="true"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M3 12.5H7.2L9.4 6.5L13.1 17.5L15.7 10.5L17.4 12.5H21"
            stroke="white"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <span
          className={`font-display font-bold tracking-tight text-[17px] leading-none ${
            isLight ? "text-white" : "text-navy-900"
          }`}
        >
          RED PULSE <span className={isLight ? "text-crimson-200" : "text-crimson-600"}>AI</span>
        </span>
      )}
    </div>
  );
};
