import React, { useEffect, useMemo, useRef, useState } from "react";
import MarkdownPreview from "@uiw/react-markdown-preview";
import { ChevronDown } from "lucide-react";

interface MarkdownAccordionProps {
  source: string;
  style?: React.CSSProperties;
}

interface Section {
  title: string;
  content: string;
  level: number;
}

type ParsedContent =
  | {
      type: "accordion";
      introContent?: string;
      sections: Section[];
      outroContent?: string;
    }
  | {
      type: "headings";
      sections: Section[];
    };

const extractAccordionSections = (markdown: string): ParsedContent | null => {
  const accordionRegex =
    /<accordion\s+title="([^"]+)"\s*>([\s\S]*?)<\/accordion>/gi;
  const sections: Section[] = [];
  let match: RegExpExecArray | null;
  let cursor = 0;
  let introContent = "";

  while ((match = accordionRegex.exec(markdown)) !== null) {
    const [fullMatch, rawTitle, rawContent] = match;
    const startIndex = match.index;

    if (sections.length === 0 && startIndex > 0) {
      introContent = markdown.slice(0, startIndex).trim();
    }

    sections.push({
      title: rawTitle.trim(),
      content: rawContent.trim(),
      level: 2,
    });

    cursor = startIndex + fullMatch.length;
  }

  if (sections.length === 0) {
    return null;
  }

  const outroContent = markdown.slice(cursor).trim();

  return {
    type: "accordion",
    introContent: introContent || undefined,
    sections,
    outroContent: outroContent || undefined,
  };
};

const normalizeAccordionMarkup = (markdown: string): string =>
  markdown
    .replace(
      /<accordion\s+title="([^"]+)"\s*>/gi,
      (_, title) => `\n## ${title.trim()}\n`
    )
    .replace(/<\/accordion>/gi, "\n");

const parseHeadingSections = (markdown: string): ParsedContent => {
  const normalized = normalizeAccordionMarkup(markdown);
  const lines = normalized.split("\n");
  const sections: Section[] = [];
  let currentSection: Section | null = null;
  let beforeFirstHeading: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^(#{2,})\s+(.+)$/);

    if (headingMatch) {
      if (currentSection) {
        sections.push(currentSection);
      }

      if (beforeFirstHeading.length > 0 && sections.length === 0) {
        sections.push({
          title: "Introduction",
          content: beforeFirstHeading.join("\n").trim(),
          level: 0,
        });
        beforeFirstHeading = [];
      }

      const level = headingMatch[1].length;
      const title = headingMatch[2].trim();
      currentSection = {
        title,
        content: "",
        level,
      };
    } else {
      if (currentSection) {
        currentSection.content += line + "\n";
      } else {
        beforeFirstHeading.push(line);
      }
    }
  }

  if (currentSection) {
    sections.push(currentSection);
  }

  if (sections.length === 0 && beforeFirstHeading.length > 0) {
    sections.push({
      title: "Content",
      content: beforeFirstHeading.join("\n").trim(),
      level: 0,
    });
  }

  return { type: "headings", sections };
};

/**
 * Parses markdown content and extracts sections based on explicit accordion tags first,
 * falling back to heading-based parsing when no accordion markup is present.
 */
const parseMarkdownSections = (markdown: string): ParsedContent => {
  return extractAccordionSections(markdown) ?? parseHeadingSections(markdown);
};

const ensureBulletLineBreaks = (markdown: string): string =>
  markdown.replace(/\n•\s+/g, "\n\n• ");

const MarkdownAccordion: React.FC<MarkdownAccordionProps> = ({
  source,
  style,
}) => {
  const mergedStyle = useMemo(
    () => ({ ...style, fontFamily: "Sofia Pro, sans-serif" }),
    [style]
  );
  const normalizedSource = useMemo(
    () => ensureBulletLineBreaks(source),
    [source]
  );
  const parsed = useMemo(
    () => parseMarkdownSections(normalizedSource),
    [normalizedSource]
  );

  if (parsed.type === "headings" && parsed.sections.length <= 1) {
    return <MarkdownPreview source={normalizedSource} style={mergedStyle} />;
  }

  const introContent =
    parsed.type === "accordion"
      ? parsed.introContent
      : parsed.sections.find((s) => s.level === 0)?.content;

  const accordionSections =
    parsed.type === "accordion"
      ? parsed.sections
      : parsed.sections.filter((s) => s.level > 0);

  const trailingContent =
    parsed.type === "accordion" ? parsed.outroContent : undefined;

  if (accordionSections.length === 0) {
    return <MarkdownPreview source={normalizedSource} style={mergedStyle} />;
  }
  const [openIndex, setOpenIndex] = useState<number>(-1);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const sectionCount = accordionSections.length;

  useEffect(() => {
    setOpenIndex(-1);
  }, [source, sectionCount]);

  const toggleSection = (index: number) => {
    setOpenIndex((prev) => (prev === index ? -1 : index));
  };

  useEffect(() => {
    if (openIndex < 0) return;
    const target = buttonRefs.current[openIndex];
    target?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [openIndex]);

  return (
    <div style={mergedStyle} className="space-y-4 text-[#2d2013] font-sofiapro">
      {/* Render intro content if exists */}
      {introContent && (
        // rounded-md border border-[#D3C8BB]
        <div className="rounded-xl px-3.5 py-3 text-[14px] leading-7">
          <MarkdownPreview
            source={introContent}
            className="markdown-accordion-body font-sofiapro"
            style={{
              ...mergedStyle,
              padding: 0,
              backgroundColor: "transparent",
              fontFamily: "Sofia Pro, sans-serif",
            }}
          />
        </div>
      )}

      {/* Render accordion sections */}
      <div className="space-y-3 rounded-md p-1">
        {accordionSections.map((section, index) => {
          const isOpen = openIndex === index;
          const panelId = `markdown-accordion-panel-${index}`;

          return (
            <div
              key={section.title + index}
              className="overflow-hidden rounded-md border border-[#D3C8BB] bg-[#F3ECE4] shadow-[0_15px_30px_rgba(59,41,18,0.08)]"
            >
              <button
                type="button"
                ref={(element) => {
                  buttonRefs.current[index] = element;
                }}
                className={` font-sofiapro
              text-[14px]
              font-semibold
              style-medium
              leading-[125%] flex w-full items-center gap-2 rounded-xl px-1 py-2 text-left transition hover:bg-[#F0E4D9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d6983b] ${
                isOpen ? "rounded-b-none" : ""
              }`}
                style={{
                  color: "#1d1b19",
                }}
                onClick={() => toggleSection(index)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                aria-label={`Toggle ${section.title}`}
              >
                <span className="flex-1">{section.title}</span>
                <ChevronDown
                  size={18}
                  className={`text-[#a0825c] transition-transform duration-200 ${
                    isOpen ? "rotate-180" : "rotate-0"
                  }`}
                />
              </button>
              <div
                id={panelId}
                aria-hidden={!isOpen}
                className={`overflow-hidden transition-[max-height] duration-300 ease-out ${
                  isOpen ? "max-h-none" : "max-h-0"
                }`}
              >
                <div
                  className={`markdown-accordion-body border-t px-3 pb-4 pt-2 overflow-x-auto ${
                    isOpen ? "border-transparent" : "border-transparent"
                  }`}
                  style={{ WebkitOverflowScrolling: "touch" }}
                >
                  <MarkdownPreview
                    source={section.content.trim()}
                    className="markdown-accordion-body chatContent font-sofiapro"
                    style={{
                      ...mergedStyle,
                      padding: 0,
                      backgroundColor: "transparent",
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {trailingContent && (
        <div className="rounded-xl px-3.5 py-3 userresponse-sofiapro">
          <MarkdownPreview
            source={trailingContent}
            className="markdown-accordion-body chatContent font-sofiapro"
            style={{
              ...mergedStyle,
              padding: 0,
              backgroundColor: "transparent",
            }}
          />
        </div>
      )}
    </div>
  );
};

const accordionStyles = `
  .markdown-accordion-body .wmde-markdown {
    background: transparent;
    font-family: "Sofia Pro", sans-serif;
  font-size: 14px;
  font-weight: 300;
  font-style: light;
  line-height: 140%;
  color: #1d1b19;
    text-align: left;
    margin: 0;
    padding-left: 0;
  }
  .markdown-accordion-body .wmde-markdown p {
  font-family: "Sofia Pro", sans-serif;
  font-size: 14px;
  font-weight: 300;
  line-height: 140%;
  color: #1d1b19;
    // margin: 0 0 0.65rem;
  }

  .markdown-accordion-body .wmde-markdown strong {
  font-family: "Sofia Pro", sans-serif;
  font-weight: 800;
  font-style: medium;
  font-size: 14px;
  line-height: 125%;
  letter-spacing: 0%;
  vertical-align: middle;
    color: #1d1b19;
  }
  .markdown-accordion-body .wmde-markdown table {
  font-family: "Sofia Pro", sans-serif;
  font-size: 14px;
  font-weight: 300;
  font-style: light;
  line-height: 140%;
    width: 100%;
    min-width: 100%;
    max-width: 100%;
    border-collapse: collapse;
    background: transparent;
    color: inherit;
    table-layout: fixed;
    // table-layout: auto;
  }
    .markdown-accordion-body .wmde-markdown ul,
    .markdown-accordion-body .wmde-markdown ol {
    margin-left: .2rem;
    margin-bottom: 0.65rem;
    padding-left: 1em;
  }
  .markdown-accordion-body .wmde-markdown th,
  .markdown-accordion-body .wmde-markdown td {
    border: 1px solid #d3c8bb;
    padding: 0.45rem 0.6rem;
    background: transparent;
    color: inherit;
    word-break: break-word;
    white-space: normal;
    overflow-wrap: anywhere;
    word-wrap: break-word;
    hyphens: auto;
  }
  .markdown-accordion-body .wmde-markdown th {
    font-weight: 600;
    text-align: left;
  }
  [data-theme="dark"] .markdown-accordion-body .wmde-markdown th,
  [data-theme="dark"] .markdown-accordion-body .wmde-markdown td {
    color: #ffffff;
    border-color: rgba(255, 255, 255, 0.35);
  }
  [data-theme="dark"] .markdown-accordion-body .wmde-markdown table {
    color: #ffffff;
  }
  .markdown-accordion-body .wmde-markdown table tr,
  .markdown-accordion-body .wmde-markdown table tr:nth-child(2n) {
    background-color: transparent !important;
  }
  // [data-theme="dark"] .markdown-accordion-body .wmde-markdown table tr,
  // [data-theme="dark"] .markdown-accordion-body .wmde-markdown table tr:nth-child(2n) {
  //   background-color: transparent !important;
  // }
`;

if (
  typeof document !== "undefined" &&
  !document.getElementById("markdown-accordion-styles")
) {
  const styleTag = document.createElement("style");
  styleTag.id = "markdown-accordion-styles";
  styleTag.textContent = accordionStyles;
  document.head.appendChild(styleTag);
}

export default MarkdownAccordion;
