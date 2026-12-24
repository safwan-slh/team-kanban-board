import { describe, expect, it } from "vitest";
import {
  applyMentionReplacement,
  extractMentionedUserIds,
  filterMentionCandidates,
  getActiveMentionQuery,
  tokenizeMentions,
  type MentionCandidate,
} from "@/lib/mentions";
import {
  dedupeNotificationPayloads,
  getNotificationHref,
  truncateNotificationBody,
} from "@/lib/notification-utils";

const members: MentionCandidate[] = [
  { id: "u1", name: "Alice", email: "alice@example.com" },
  { id: "u2", name: "Alice Chen", email: "achen@example.com" },
  { id: "u3", name: "Bob Smith", email: "bob.smith@example.com" },
];

describe("mentions", () => {
  it("extracts mentioned users preferring longest name match", () => {
    const ids = extractMentionedUserIds(
      "Hey @Alice Chen and @Alice, please review with @bob.smith!",
      members
    );
    expect(ids).toEqual(["u2", "u1", "u3"]);
  });

  it("ignores email addresses that are not mentions", () => {
    const ids = extractMentionedUserIds(
      "Contact support@example.com or foo@alice@example.com",
      members
    );
    expect(ids).toEqual([]);
  });

  it("deduplicates repeated mentions and matches case-insensitively", () => {
    const ids = extractMentionedUserIds(
      "@alice chen can you check? Thanks @ALICE CHEN.",
      members
    );
    expect(ids).toEqual(["u2"]);
  });

  it("tokenizes comment content into text and mention segments", () => {
    const tokens = tokenizeMentions("Hi @Bob Smith, cc @Alice!", members);
    expect(tokens).toEqual([
      { type: "text", text: "Hi " },
      { type: "mention", text: "@Bob Smith", userId: "u3", name: "Bob Smith" },
      { type: "text", text: ", cc " },
      { type: "mention", text: "@Alice", userId: "u1", name: "Alice" },
      { type: "text", text: "!" },
    ]);
  });

  it("detects active mention query at cursor", () => {
    expect(getActiveMentionQuery("Hello @ali", 10)).toEqual({
      startIndex: 6,
      endIndex: 10,
      query: "ali",
    });
    expect(getActiveMentionQuery("Hello @Alice Ch", 15)).toEqual({
      startIndex: 6,
      endIndex: 15,
      query: "Alice Ch",
    });
    expect(getActiveMentionQuery("foo@bar", 7)).toBeNull();
    expect(getActiveMentionQuery("Hello @Alice how are", 20)).toBeNull();
  });

  it("filters mention candidates and applies replacement cleanly", () => {
    const matches = filterMentionCandidates(members, "ali", "u1");
    expect(matches.map((m) => m.id)).toEqual(["u2"]);

    const active = getActiveMentionQuery("Ping @ali please", 9);
    expect(active).not.toBeNull();
    const replaced = applyMentionReplacement(
      "Ping @ali please",
      active!,
      "Alice Chen"
    );
    expect(replaced).toEqual({
      nextText: "Ping @Alice Chen  please",
      nextCursorPos: 17,
    });
  });
});

describe("notification-utils", () => {
  it("deduplicates by recipient and excludes self notifications", () => {
    const result = dedupeNotificationPayloads([
      { recipientId: "u1", actorId: "u1", type: "COMMENT_MENTION" },
      { recipientId: "u2", actorId: "u1", type: "COMMENT_MENTION" },
      { recipientId: "u2", actorId: "u1", type: "TASK_COMMENTED" },
      { recipientId: "u3", actorId: "u1", type: "TASK_COMMENTED" },
    ]);
    expect(result).toEqual([
      { recipientId: "u2", actorId: "u1", type: "COMMENT_MENTION" },
      { recipientId: "u3", actorId: "u1", type: "TASK_COMMENTED" },
    ]);
  });

  it("truncates long bodies and normalizes whitespace", () => {
    expect(truncateNotificationBody("  hello   world  ", 50)).toBe(
      "hello world"
    );
    expect(truncateNotificationBody("abcdefghij", 6)).toBe("abcde…");
    expect(truncateNotificationBody("   ")).toBeNull();
  });

  it("builds task and invitation deep-link hrefs with fallbacks", () => {
    expect(
      getNotificationHref({
        workspaceId: "ws1",
        boardId: "b1",
        taskId: "t1",
      })
    ).toBe("/workspaces/ws1/boards/b1?task=t1");
    expect(
      getNotificationHref({
        workspaceId: "ws1",
        boardId: "b1",
        taskId: null,
      })
    ).toBe("/workspaces/ws1/boards/b1");
    expect(
      getNotificationHref({
        workspaceId: "ws1",
        boardId: null,
        taskId: null,
      })
    ).toBe("/workspaces/ws1");
    expect(
      getNotificationHref({
        workspaceId: "ws1",
        boardId: null,
        taskId: null,
        type: "WORKSPACE_INVITE",
        invitationToken: "tok123",
        invitationStatus: "PENDING",
      })
    ).toBe("/invite/tok123");
    expect(
      getNotificationHref({
        workspaceId: "ws1",
        boardId: null,
        taskId: null,
        type: "WORKSPACE_INVITE_ACCEPTED",
      })
    ).toBe("/workspaces/ws1/members");
    expect(
      getNotificationHref({
        workspaceId: "ws1",
        boardId: null,
        taskId: null,
        type: "WORKSPACE_INVITE_DECLINED",
      })
    ).toBe("/workspaces/ws1/members");
  });
});
