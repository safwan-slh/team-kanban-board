"use client";

import { Fragment } from "react";
import { parseMarkdownBlocks, parseMarkdownInline } from "@/lib/markdown";
import { cn } from "@/lib/utils";

interface MarkdownPreviewProps {
  content: string;
  className?: string;
}

function renderInline(text: string) {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const tokens = parseMarkdownInline(line);
    return (
      <Fragment key={lineIdx}>
        {lineIdx > 0 && <br />}
        {tokens.map((token, idx) => {
          switch (token.type) {
            case "code":
              return (
                <code
                  key={idx}
                  className="rounded bg-muted px-1 py-0.5 font-mono text-[12px] text-foreground"
                >
                  {token.content}
                </code>
              );
            case "bold":
              return (
                <strong key={idx} className="font-semibold text-foreground">
                  {token.content}
                </strong>
              );
            case "italic":
              return (
                <em key={idx} className="italic">
                  {token.content}
                </em>
              );
            case "strike":
              return (
                <del key={idx} className="text-muted-foreground line-through">
                  {token.content}
                </del>
              );
            case "link":
              return (
                <a
                  key={idx}
                  href={token.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-medium text-foreground underline decoration-foreground/40 underline-offset-2 transition-colors hover:decoration-foreground"
                >
                  {token.label}
                </a>
              );
            default:
              return <Fragment key={idx}>{token.content}</Fragment>;
          }
        })}
      </Fragment>
    );
  });
}

export function MarkdownPreview({ content, className }: MarkdownPreviewProps) {
  const blocks = parseMarkdownBlocks(content);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "space-y-2.5 text-sm leading-relaxed text-foreground/90 break-words",
        className
      )}
    >
      {blocks.map((block, idx) => {
        switch (block.type) {
          case "heading":
            if (block.level === 1) {
              return (
                <h1
                  key={idx}
                  className="text-base font-semibold tracking-tight text-foreground"
                >
                  {renderInline(block.text)}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2
                  key={idx}
                  className="text-sm font-semibold tracking-tight text-foreground"
                >
                  {renderInline(block.text)}
                </h2>
              );
            }
            return (
              <h3
                key={idx}
                className="text-xs font-semibold uppercase tracking-wide text-foreground"
              >
                {renderInline(block.text)}
              </h3>
            );

          case "code":
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-md border border-border bg-muted/60"
              >
                {block.language && (
                  <div className="border-b border-border/70 bg-muted/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {block.language}
                  </div>
                )}
                <pre className="overflow-x-auto p-2.5 font-mono text-xs leading-relaxed text-foreground">
                  <code>{block.content}</code>
                </pre>
              </div>
            );

          case "ul":
            return (
              <ul
                key={idx}
                className="list-disc space-y-1 pl-5 marker:text-muted-foreground"
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInline(item)}</li>
                ))}
              </ul>
            );

          case "ol":
            return (
              <ol
                key={idx}
                className="list-decimal space-y-1 pl-5 marker:text-muted-foreground"
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInline(item)}</li>
                ))}
              </ol>
            );

          case "blockquote":
            return (
              <blockquote
                key={idx}
                className="border-l-2 border-border pl-3 text-muted-foreground italic"
              >
                {renderInline(block.lines.join("\n"))}
              </blockquote>
            );

          case "hr":
            return <hr key={idx} className="border-border" />;

          case "paragraph":
          default:
            return (
              <p key={idx} className="leading-relaxed">
                {renderInline(block.text)}
              </p>
            );
        }
      })}
    </div>
  );
}
