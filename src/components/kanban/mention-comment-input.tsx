"use client";

import { AtSign, Loader2, Send } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import {
  applyMentionReplacement,
  filterMentionCandidates,
  getActiveMentionQuery,
  type ActiveMentionQuery,
} from "@/lib/mentions";
import { cn } from "@/lib/utils";
import type { WorkspaceMemberItem } from "@/types/kanban";

interface MentionCommentInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  members: WorkspaceMemberItem[];
  currentUserId: string;
  disabled?: boolean;
  isSubmitting?: boolean;
  placeholder?: string;
}

export function MentionCommentInput({
  value,
  onChange,
  onSubmit,
  members,
  currentUserId,
  disabled = false,
  isSubmitting = false,
  placeholder = "Write a comment... (type @ to mention)",
}: MentionCommentInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [activeMention, setActiveMention] = useState<ActiveMentionQuery | null>(
    null
  );
  const [selectedIndex, setSelectedIndex] = useState(0);

  const candidates = useMemo(() => {
    if (!activeMention) return [];
    const mapped = members.map((m) => ({
      id: m.userId,
      name: m.user.name,
      email: m.user.email,
      image: m.user.image,
      role: m.role,
    }));
    const withoutSelf = filterMentionCandidates(
      mapped,
      activeMention.query,
      currentUserId
    );
    // If the user is the only member in the workspace, allow mentioning self for testing/reference
    if (withoutSelf.length === 0 && mapped.length === 1) {
      return filterMentionCandidates(mapped, activeMention.query);
    }
    return withoutSelf;
  }, [activeMention, members, currentUserId]);

  const showMenu = Boolean(activeMention && candidates.length > 0);
  const clampedIndex =
    candidates.length > 0 ? Math.min(selectedIndex, candidates.length - 1) : 0;

  function updateMentionState(nextValue: string, cursorPos: number | null) {
    if (cursorPos === null) {
      setActiveMention(null);
      return;
    }
    setActiveMention(getActiveMentionQuery(nextValue, cursorPos));
    setSelectedIndex(0);
  }

  function handleSelectCandidate(name: string) {
    if (!activeMention) return;
    const { nextText, nextCursorPos } = applyMentionReplacement(
      value,
      activeMention,
      name
    );
    onChange(nextText);
    setActiveMention(null);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursorPos, nextCursorPos);
      }
    });
  }

  function handleTriggerAtButton() {
    const el = inputRef.current;
    const cursor = el?.selectionStart ?? value.length;
    const needsLeadingSpace =
      cursor > 0 && !/\s/.test(value[cursor - 1] ?? "");
    const insertion = needsLeadingSpace ? " @" : "@";
    const nextText = `${value.slice(0, cursor)}${insertion}${value.slice(cursor)}`;
    const nextCursor = cursor + insertion.length;
    onChange(nextText);
    setActiveMention(getActiveMentionQuery(nextText, nextCursor));
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (showMenu) return;
        const trimmed = value.trim();
        if (!trimmed) return;
        onSubmit(trimmed);
        setActiveMention(null);
      }}
      className="relative flex gap-2"
    >
      {showMenu && (
        <div
          role="listbox"
          aria-label="Mention a workspace member"
          className="absolute right-10 bottom-full left-0 z-50 mb-1.5 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Mention member
          </p>
          <div className="max-h-48 overflow-y-auto">
            {candidates.map((candidate, index) => {
              const isSelected = index === clampedIndex;
              return (
                <button
                  key={candidate.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectCandidate(candidate.name);
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                    isSelected
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-accent/60"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <UserAvatar
                      name={candidate.name}
                      image={candidate.image}
                      size="sm"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {candidate.name}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {candidate.email}
                      </span>
                    </span>
                  </span>
                  <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                    {candidate.role}
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="relative flex-1">
        <Input
          ref={inputRef}
          placeholder={placeholder}
          value={value}
          disabled={disabled || isSubmitting}
          className="pr-8"
          onChange={(e) => {
            onChange(e.target.value);
            updateMentionState(e.target.value, e.target.selectionStart);
          }}
          onClick={(e) => {
            updateMentionState(value, e.currentTarget.selectionStart);
          }}
          onKeyUp={(e) => {
            if (
              e.key === "ArrowLeft" ||
              e.key === "ArrowRight" ||
              e.key === "Home" ||
              e.key === "End"
            ) {
              updateMentionState(value, e.currentTarget.selectionStart);
            }
          }}
          onBlur={() => {
            // Delay slightly so mouseDown on option fires cleanly
            setTimeout(() => setActiveMention(null), 120);
          }}
          onKeyDown={(e) => {
            if (!showMenu) return;

            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelectedIndex((prev) => (prev + 1) % candidates.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelectedIndex(
                (prev) => (prev - 1 + candidates.length) % candidates.length
              );
            } else if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              const chosen = candidates[clampedIndex];
              if (chosen) {
                handleSelectCandidate(chosen.name);
              }
            } else if (e.key === "Escape") {
              e.preventDefault();
              setActiveMention(null);
            }
          }}
        />
        <button
          type="button"
          onClick={handleTriggerAtButton}
          disabled={disabled || isSubmitting}
          title="Mention someone (@)"
          aria-label="Mention a teammate"
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        >
          <AtSign className="size-3.5" />
        </button>
      </div>

      <Button
        type="submit"
        size="icon"
        disabled={disabled || isSubmitting || !value.trim()}
        aria-label="Send comment"
      >
        {isSubmitting ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Send className="size-4" />
        )}
      </Button>
    </form>
  );
}
