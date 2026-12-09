import React from "react";

interface MarkdownBlock {
  type: "h2" | "h3" | "ul" | "blockquote" | "p";
  content: string | string[];
}

function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let listBuffer: string[] = [];
  let paragraphBuffer: string[] = [];

  function flushList() {
    if (listBuffer.length > 0) {
      blocks.push({ type: "ul", content: listBuffer });
      listBuffer = [];
    }
  }

  function flushParagraph() {
    if (paragraphBuffer.length > 0) {
      blocks.push({ type: "p", content: paragraphBuffer.join(" ") });
      paragraphBuffer = [];
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushList();
      flushParagraph();
      continue;
    }

    if (line.startsWith("### ")) {
      flushList();
      flushParagraph();
      blocks.push({ type: "h3", content: line.slice(4).trim() });
      continue;
    }

    if (line.startsWith("## ") || line.startsWith("# ")) {
      flushList();
      flushParagraph();
      blocks.push({
        type: "h2",
        content: line.replace(/^#{1,2}\s+/, "").trim(),
      });
      continue;
    }

    if (line.startsWith("> ")) {
      flushList();
      flushParagraph();
      blocks.push({ type: "blockquote", content: line.slice(2).trim() });
      continue;
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      flushParagraph();
      listBuffer.push(line.slice(2).trim());
      continue;
    }

    flushList();
    paragraphBuffer.push(line);
  }

  flushList();
  flushParagraph();

  return blocks;
}

function renderInlineFormatting(text: string): React.ReactNode {
  const segments = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return segments.map((segment, index) => {
    if (segment.startsWith("**") && segment.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold text-foreground">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    if (segment.startsWith("`") && segment.endsWith("`")) {
      return (
        <code
          key={index}
          className="rounded bg-muted px-1.5 py-0.5 text-[0.9em] text-foreground"
        >
          {segment.slice(1, -1)}
        </code>
      );
    }
    return segment;
  });
}

export function EditorialMarkdown({ content }: { content: string }) {
  const blocks = parseMarkdown(content);

  return (
    <div className="flex max-w-[65ch] flex-col gap-6 text-base leading-relaxed text-foreground/90">
      {blocks.map((block, index) => {
        if (block.type === "h2") {
          return (
            <h2
              key={index}
              className="mt-4 border-t border-border pt-6 font-heading text-2xl font-medium tracking-tight text-foreground sm:text-3xl"
            >
              {block.content as string}
            </h2>
          );
        }

        if (block.type === "h3") {
          return (
            <h3
              key={index}
              className="mt-2 font-heading text-xl font-medium text-foreground"
            >
              {block.content as string}
            </h3>
          );
        }

        if (block.type === "blockquote") {
          return (
            <blockquote
              key={index}
              className="border-l-2 border-primary pl-5 italic text-muted-foreground"
            >
              {renderInlineFormatting(block.content as string)}
            </blockquote>
          );
        }

        if (block.type === "ul") {
          const items = block.content as string[];
          return (
            <ul key={index} className="flex flex-col gap-3 pl-5 list-disc">
              {items.map((item, idx) => (
                <li key={idx} className="leading-relaxed text-foreground/90">
                  {renderInlineFormatting(item)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={index} className="leading-relaxed text-foreground/90">
            {renderInlineFormatting(block.content as string)}
          </p>
        );
      })}
    </div>
  );
}
