import { describe, expect, it } from "vitest";
import {
  isSafeMarkdownUrl,
  parseMarkdownBlocks,
  parseMarkdownInline,
} from "@/lib/markdown";

describe("markdown parser & safety", () => {
  it("allows only http, https, and mailto URLs and blocks unsafe schemes", () => {
    expect(isSafeMarkdownUrl("https://vercel.com/docs")).toBe(true);
    expect(isSafeMarkdownUrl("http://localhost:3000")).toBe(true);
    expect(isSafeMarkdownUrl("mailto:team@example.com")).toBe(true);

    expect(isSafeMarkdownUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeMarkdownUrl("JAVASCRIPT:alert(1)")).toBe(false);
    expect(isSafeMarkdownUrl("data:text/html,<script>alert(1)</script>")).toBe(
      false
    );
    expect(isSafeMarkdownUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeMarkdownUrl("")).toBe(false);
  });

  it("parses headings, lists, code blocks, blockquotes, and paragraphs", () => {
    const md = [
      "# Sprint Goals",
      "",
      "Ship **Phase 2** cleanly.",
      "",
      "- Markdown description",
      "- Grouped list view",
      "",
      "1. Write parser",
      "2. Add tests",
      "",
      "> Keep everything XSS-safe.",
      "",
      "```ts",
      "const ok = true;",
      "```",
    ].join("\n");

    const blocks = parseMarkdownBlocks(md);
    expect(blocks).toEqual([
      { type: "heading", level: 1, text: "Sprint Goals" },
      { type: "paragraph", text: "Ship **Phase 2** cleanly." },
      { type: "ul", items: ["Markdown description", "Grouped list view"] },
      { type: "ol", items: ["Write parser", "Add tests"] },
      { type: "blockquote", lines: ["Keep everything XSS-safe."] },
      { type: "code", language: "ts", content: "const ok = true;" },
    ]);
  });

  it("parses inline bold, italic, code, strike, and safe links", () => {
    const tokens = parseMarkdownInline(
      "Use **bold**, *italic*, ~~old~~, `npm test`, and [Docs](https://example.com) or https://vercel.com."
    );

    expect(tokens).toContainEqual({ type: "bold", content: "bold" });
    expect(tokens).toContainEqual({ type: "italic", content: "italic" });
    expect(tokens).toContainEqual({ type: "strike", content: "old" });
    expect(tokens).toContainEqual({ type: "code", content: "npm test" });
    expect(tokens).toContainEqual({
      type: "link",
      label: "Docs",
      href: "https://example.com",
    });
    expect(tokens).toContainEqual({
      type: "link",
      label: "https://vercel.com",
      href: "https://vercel.com",
    });

    const wikiTokens = parseMarkdownInline(
      "See [Kanban](https://en.wikipedia.org/wiki/Kanban_(development))"
    );
    expect(wikiTokens).toContainEqual({
      type: "link",
      label: "Kanban",
      href: "https://en.wikipedia.org/wiki/Kanban_(development)",
    });
  });

  it("neutralizes unsafe markdown link protocols and preserves raw HTML as plain text", () => {
    const unsafeLinkTokens = parseMarkdownInline(
      "Click [here](javascript:alert(1)) or <script>alert(1)</script>"
    );

    expect(unsafeLinkTokens.some((t) => t.type === "link")).toBe(false);
    expect(unsafeLinkTokens).toContainEqual({ type: "text", content: "here" });
    expect(unsafeLinkTokens).toContainEqual({
      type: "text",
      content: " or <script>alert(1)</script>",
    });
  });
});
