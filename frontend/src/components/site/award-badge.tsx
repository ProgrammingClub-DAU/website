"use client";

import React from "react";
import { Crown, Flame, Rocket, Award } from "lucide-react";
import type { AwardType } from "@/types/api";

interface AwardBadgeProps {
  awardType: AwardType;
  metricValue?: number;
  platform?: "CODEFORCES" | "LEETCODE" | null;
  size?: "sm" | "md" | "lg";
}

export function AwardBadge({ awardType, metricValue, platform, size = "md" }: AwardBadgeProps) {
  const config = {
    CODER_OF_THE_WEEK: {
      label: "Coder of the Week",
      icon: <Crown className={size === "sm" ? "size-3" : size === "lg" ? "size-5" : "size-4"} />,
      // Darker text in the light theme: the pale tints are unreadable on white.
      bg: "bg-warn/15 border-warn/30 text-warn",
      valueSuffix: "pts",
    },
    MOST_SOLVED: {
      label: "Most Solved",
      icon: <Flame className={size === "sm" ? "size-3" : size === "lg" ? "size-5" : "size-4"} />,
      bg: "bg-warn/15 border-warn/30 text-warn",
      valueSuffix: "solves",
    },
    BIGGEST_RATING_JUMP: {
      label: "Biggest Rating Jump",
      icon: <Rocket className={size === "sm" ? "size-3" : size === "lg" ? "size-5" : "size-4"} />,
      bg: "bg-info/15 border-info/30 text-info",
      valueSuffix: platform ? `on ${platform === "CODEFORCES" ? "CF" : "LC"}` : "pts",
    },
  }[awardType] || {
    label: "Club Award",
    icon: <Award className="size-4" />,
    bg: "bg-surface-2 border-border text-foreground",
    valueSuffix: "",
  };

  const sizeClasses = {
    sm: "px-2 py-0.5 text-xs gap-1",
    md: "px-2.5 py-1 text-xs gap-1.5",
    lg: "px-3.5 py-1.5 text-sm gap-2",
  }[size];

  return (
    <span
      className={`inline-flex items-center rounded-full border tabular-nums font-semibold tracking-tight ${config.bg} ${sizeClasses}`}
    >
      {config.icon}
      <span>{config.label}</span>
      {metricValue != null && (
        <span className="opacity-90 font-bold ml-0.5">
          ({awardType === "BIGGEST_RATING_JUMP" ? `+${metricValue}` : metricValue}{" "}
          {config.valueSuffix})
        </span>
      )}
    </span>
  );
}
