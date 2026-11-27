'use client';

import React from 'react';

interface OsmidaBrandProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  subtitleText?: string;
  className?: string;
}

export default function OsmidaBrand({
  size = 'md',
  showSubtitle = false,
  subtitleText = 'Platform',
  className = '',
}: OsmidaBrandProps) {
  // Font scale configurations
  const textStyles = {
    sm: 'text-base font-bold',
    md: 'text-xl font-bold',
    lg: 'text-2xl sm:text-3xl font-extrabold',
    xl: 'text-3xl sm:text-4xl font-black',
  };

  return (
    <div
      className={`inline-flex flex-col select-none ${className}`}
      aria-label="Osmida Ai"
    >
      <div
        className={`font-brand text-white tracking-tight flex items-baseline leading-none ${textStyles[size]}`}
      >
        Osmida Ai
      </div>

      {showSubtitle && (
        <span className="text-[10px] text-text-muted font-medium tracking-wider uppercase mt-1">
          {subtitleText}
        </span>
      )}
    </div>
  );
}
