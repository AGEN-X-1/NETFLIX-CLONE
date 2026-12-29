"use client";

import React from "react";

export function SkeletonRow() {
  return (
    <div className="px-4 md:px-10 py-4 space-y-3 animate-pulse">
      <div className="h-6 w-48 bg-neutral-800 rounded" />
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex-shrink-0 w-[180px] md:w-[235px] aspect-[16/10] bg-neutral-800/80 rounded-md"
          />
        ))}
      </div>
    </div>
  );
}
