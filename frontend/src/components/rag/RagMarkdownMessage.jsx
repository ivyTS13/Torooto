import React, { Fragment, useMemo } from "react";

const CITATION_REGEX = /\[([^[\]]+?,\s*p\.?\s*[\d,\s\-–]+)\]/gi;
const INLINE_TOKEN_REGEX =
  /(\*\*[^*]+?\*\*|\*[^*\n]+?\*|`[^`\n]+?`|\[[^[\]]+?,\s*p\.?\s*[\d,\s\-–]+\])/gi;

function normalizeCitation(rawInner) {
  const commaIdx = rawInner.lastIndexOf(",");
  if (commaIdx === -1) {
    return { title: rawInner.trim(), pageLabel: rawInner.trim() };
  }

  const rawTitle = rawInner.slice(0, commaIdx).trim().replace(/_/g, " ");
  const rawPage = rawInner
    .slice(commaIdx + 1)
    .trim()
    .replace(/^p\.?\s*/i, "p. ");
  return {
    title: rawTitle,
    pageLabel: rawPage,
  };
}

function renderInlineNodes(text, onCitationClick, keyPrefix) {
  if (!text) return null;

  // Collapse immediate duplicate identical citations (e.g. "[Manual, p. 4] [Manual, p. 4]")
  const dedupedText = text.replace(
    /(\[[^[\]]+?,\s*p\.?\s*[\d,\s\-–]+\])\s*\1/gi,
    "$1",
  );

  const parts = [];
  let lastIndex = 0;
  INLINE_TOKEN_REGEX.lastIndex = 0;
  let match;
  let tokenIdx = 0;

  while ((match = INLINE_TOKEN_REGEX.exec(dedupedText)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <Fragment key={`${keyPrefix}-t-${tokenIdx++}`}>
          {dedupedText.slice(lastIndex, match.index)}
        </Fragment>,
      );
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const inner = token.slice(2, -2);
      parts.push(
        <strong
          key={`${keyPrefix}-b-${tokenIdx++}`}
          className="font-semibold text-[#FAF6EE]"
        >
          {renderInlineWithCitationsOnly(
            inner,
            onCitationClick,
            `${keyPrefix}-bi-${tokenIdx}`,
          )}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      const inner = token.slice(1, -1);
      parts.push(
        <em
          key={`${keyPrefix}-i-${tokenIdx++}`}
          className="italic text-[#DDD5C7]"
        >
          {inner}
        </em>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${tokenIdx++}`}
          className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[12px] text-[#E2C686]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("[") && token.endsWith("]")) {
      const { title, pageLabel } = normalizeCitation(token.slice(1, -1));
      parts.push(
        <button
          key={`${keyPrefix}-cit-${tokenIdx++}`}
          type="button"
          title={`${title} (${pageLabel})`}
          onClick={() => onCitationClick?.()}
          className="inline-flex items-center rounded bg-[#C5A059]/15 border border-[#C5A059]/30 px-1.5 py-0.5 mx-0.5 font-mono text-[11px] leading-none text-[#DFC285] hover:bg-[#C5A059]/25 transition-colors align-baseline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
        >
          {pageLabel}
        </button>,
      );
    }

    lastIndex = INLINE_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < dedupedText.length) {
    parts.push(
      <Fragment key={`${keyPrefix}-tail`}>
        {dedupedText.slice(lastIndex)}
      </Fragment>,
    );
  }

  return parts;
}

function renderInlineWithCitationsOnly(text, onCitationClick, keyPrefix) {
  CITATION_REGEX.lastIndex = 0;
  if (!CITATION_REGEX.test(text)) return text;

  const parts = [];
  let lastIndex = 0;
  CITATION_REGEX.lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = CITATION_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const { title, pageLabel } = normalizeCitation(match[1]);
    parts.push(
      <button
        key={`${keyPrefix}-cit-${idx++}`}
        type="button"
        title={`${title} (${pageLabel})`}
        onClick={() => onCitationClick?.()}
        className="inline-flex items-center rounded bg-[#C5A059]/15 border border-[#C5A059]/30 px-1.5 py-0.5 mx-0.5 font-mono text-[11px] leading-none text-[#DFC285] hover:bg-[#C5A059]/25 transition-colors align-baseline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
      >
        {pageLabel}
      </button>,
    );
    lastIndex = CITATION_REGEX.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function parseBlocks(markdown) {
  if (!markdown) return [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i++;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    const paraLines = [];
    while (i < lines.length) {
      const candidate = lines[i].trim();
      if (
        !candidate ||
        /^(#{1,3})\s+/.test(candidate) ||
        /^\d+\.\s+/.test(candidate) ||
        /^[-*•]\s+/.test(candidate)
      ) {
        break;
      }
      paraLines.push(candidate);
      i++;
    }
    blocks.push({ type: "p", text: paraLines.join(" ") });
  }

  return blocks;
}

export default function RagMarkdownMessage({
  content = "",
  isStreaming = false,
  onCitationClick = undefined,
}) {
  const blocks = useMemo(() => parseBlocks(content), [content]);

  if (blocks.length === 0 && !isStreaming) {
    return null;
  }

  const cursor = isStreaming ? (
    <span
      aria-hidden="true"
      className="inline-block w-[2px] h-[1em] bg-[#C5A059] align-middle ml-1 animate-pulse"
    />
  ) : null;

  return (
    <div className="font-sans text-[14px] sm:text-[14.5px] leading-[1.68] text-[#EDE7DC] space-y-2.5">
      {blocks.map((block, bIdx) => {
        const isLast = bIdx === blocks.length - 1;

        if (block.type === "heading") {
          const sizeClass =
            block.level === 1
              ? "text-base font-semibold text-[#F7F3EB]"
              : "text-[14.5px] font-semibold text-[#F7F3EB]";
          return (
            <h4 key={`b-${bIdx}`} className={`${sizeClass} pt-1`}>
              {renderInlineNodes(block.text, onCitationClick, `h-${bIdx}`)}
              {isLast ? cursor : null}
            </h4>
          );
        }

        if (block.type === "ol") {
          return (
            <ol
              key={`b-${bIdx}`}
              className="list-decimal pl-5 space-y-1.5 marker:text-[#C5A059] marker:font-medium"
            >
              {block.items.map((item, idx) => (
                <li key={`ol-${bIdx}-${idx}`} className="pl-1">
                  {renderInlineNodes(
                    item,
                    onCitationClick,
                    `ol-${bIdx}-${idx}`,
                  )}
                  {isLast && idx === block.items.length - 1 ? cursor : null}
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === "ul") {
          return (
            <ul
              key={`b-${bIdx}`}
              className="list-disc pl-5 space-y-1.5 marker:text-[#C5A059]/80"
            >
              {block.items.map((item, idx) => (
                <li key={`ul-${bIdx}-${idx}`} className="pl-1">
                  {renderInlineNodes(
                    item,
                    onCitationClick,
                    `ul-${bIdx}-${idx}`,
                  )}
                  {isLast && idx === block.items.length - 1 ? cursor : null}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`b-${bIdx}`}>
            {renderInlineNodes(block.text, onCitationClick, `p-${bIdx}`)}
            {isLast ? cursor : null}
          </p>
        );
      })}
    </div>
  );
}
