export interface MentionCandidate {
  id: string;
  name: string;
  email: string;
}

export type CommentToken =
  | { type: "text"; text: string }
  | { type: "mention"; text: string; userId: string; name: string };

export interface ActiveMentionQuery {
  startIndex: number;
  endIndex: number;
  query: string;
}

interface MentionMatch {
  start: number;
  end: number;
  text: string;
  userId: string;
  name: string;
}

function isBoundaryBefore(char: string | undefined): boolean {
  if (!char) return true;
  return !/[A-Za-z0-9_@.]/.test(char);
}

function isBoundaryAfter(char: string | undefined): boolean {
  if (!char) return true;
  return !/[A-Za-z0-9_]/.test(char);
}

function buildPatterns(members: MentionCandidate[]) {
  const emailLocalCounts = new Map<string, number>();
  for (const m of members) {
    const local = m.email.split("@")[0]?.trim().toLowerCase();
    if (local && local.length >= 2) {
      emailLocalCounts.set(local, (emailLocalCounts.get(local) ?? 0) + 1);
    }
  }

  const entries: Array<{
    keyLower: string;
    length: number;
    userId: string;
    name: string;
    priority: number;
  }> = [];

  for (const m of members) {
    const trimmedName = m.name.trim();
    if (trimmedName.length > 0) {
      entries.push({
        keyLower: trimmedName.toLowerCase(),
        length: trimmedName.length,
        userId: m.id,
        name: m.name,
        priority: 3,
      });
    }

    const trimmedEmail = m.email.trim().toLowerCase();
    if (trimmedEmail.length > 0) {
      entries.push({
        keyLower: trimmedEmail,
        length: trimmedEmail.length,
        userId: m.id,
        name: m.name,
        priority: 2,
      });

      const local = trimmedEmail.split("@")[0];
      if (local && local.length >= 2 && emailLocalCounts.get(local) === 1) {
        entries.push({
          keyLower: local,
          length: local.length,
          userId: m.id,
          name: m.name,
          priority: 1,
        });
      }
    }
  }

  // Sort longest match first, then by higher priority
  entries.sort((a, b) => {
    if (b.length !== a.length) return b.length - a.length;
    return b.priority - a.priority;
  });

  return entries;
}

function findMentionMatches(
  content: string,
  members: MentionCandidate[]
): MentionMatch[] {
  if (!content || members.length === 0 || !content.includes("@")) {
    return [];
  }

  const patterns = buildPatterns(members);
  if (patterns.length === 0) return [];

  const lowerContent = content.toLowerCase();
  const matches: MentionMatch[] = [];
  let i = 0;

  while (i < content.length) {
    if (content[i] !== "@" || !isBoundaryBefore(content[i - 1])) {
      i += 1;
      continue;
    }

    let matched: MentionMatch | null = null;
    for (const pattern of patterns) {
      const end = i + 1 + pattern.length;
      if (end > content.length) continue;

      if (
        lowerContent.slice(i + 1, end) === pattern.keyLower &&
        isBoundaryAfter(content[end])
      ) {
        matched = {
          start: i,
          end,
          text: content.slice(i, end),
          userId: pattern.userId,
          name: pattern.name,
        };
        break;
      }
    }

    if (matched) {
      matches.push(matched);
      i = matched.end;
    } else {
      i += 1;
    }
  }

  return matches;
}

export function extractMentionedUserIds(
  content: string,
  members: MentionCandidate[]
): string[] {
  const matches = findMentionMatches(content, members);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const m of matches) {
    if (!seen.has(m.userId)) {
      seen.add(m.userId);
      result.push(m.userId);
    }
  }

  return result;
}

export function tokenizeMentions(
  content: string,
  members: MentionCandidate[]
): CommentToken[] {
  const matches = findMentionMatches(content, members);
  if (matches.length === 0) {
    return content ? [{ type: "text", text: content }] : [];
  }

  const tokens: CommentToken[] = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.start > cursor) {
      tokens.push({ type: "text", text: content.slice(cursor, m.start) });
    }
    tokens.push({
      type: "mention",
      text: m.text,
      userId: m.userId,
      name: m.name,
    });
    cursor = m.end;
  }

  if (cursor < content.length) {
    tokens.push({ type: "text", text: content.slice(cursor) });
  }

  return tokens;
}

export function getActiveMentionQuery(
  text: string,
  cursorPos: number
): ActiveMentionQuery | null {
  const safeCursor = Math.max(0, Math.min(cursorPos, text.length));
  const beforeCursor = text.slice(0, safeCursor);

  const atIndex = beforeCursor.lastIndexOf("@");
  if (atIndex === -1) return null;

  if (!isBoundaryBefore(beforeCursor[atIndex - 1])) {
    return null;
  }

  const query = beforeCursor.slice(atIndex + 1);
  if (query.length > 40 || /[\r\n]/.test(query)) {
    return null;
  }

  // Allow at most 1 space (e.g. "Alice Ch") so normal sentences after @ don't stay open forever
  const spaceCount = (query.match(/ /g) ?? []).length;
  if (spaceCount > 1) {
    return null;
  }

  return {
    startIndex: atIndex,
    endIndex: safeCursor,
    query,
  };
}

export function filterMentionCandidates<T extends MentionCandidate>(
  members: T[],
  query: string,
  excludeUserId?: string
): T[] {
  const q = query.trim().toLowerCase();
  const filtered = members.filter((m) => {
    if (excludeUserId && m.id === excludeUserId) return false;
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
    );
  });

  if (!q) {
    return filtered.slice(0, 8);
  }

  filtered.sort((a, b) => {
    const aNameStarts = a.name.toLowerCase().startsWith(q) ? 1 : 0;
    const bNameStarts = b.name.toLowerCase().startsWith(q) ? 1 : 0;
    if (bNameStarts !== aNameStarts) return bNameStarts - aNameStarts;
    return a.name.localeCompare(b.name);
  });

  return filtered.slice(0, 8);
}

export function applyMentionReplacement(
  text: string,
  activeQuery: ActiveMentionQuery,
  memberName: string
): { nextText: string; nextCursorPos: number } {
  const before = text.slice(0, activeQuery.startIndex);
  const after = text.slice(activeQuery.endIndex);
  const insertion = `@${memberName.trim()} `;
  const nextText = `${before}${insertion}${after}`;
  const nextCursorPos = before.length + insertion.length;

  return { nextText, nextCursorPos };
}
