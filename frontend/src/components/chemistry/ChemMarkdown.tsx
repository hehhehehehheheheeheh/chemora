import { type ReactNode, useMemo } from 'react';
import { ChemFormula } from './ChemFormula';
import { LabCallout } from './LabCallout';

export interface MarkdownHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

export type MarkdownBlock =
  | { type: 'display_formula'; formula: string }
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string; id?: string }
  | { type: 'callout'; variant: 'lavender' | 'pink' | 'warning'; title: string; lines: string[] }
  | { type: 'unordered_list'; items: string[] }
  | { type: 'ordered_list'; items: string[] }
  | { type: 'paragraph'; text: string };

const HEADING_REGEX = /^(#{1,4})\s+(.+)$/;
const UNORDERED_LIST_REGEX = /^[-*]\s+/;
const ORDERED_LIST_REGEX = /^\d+\.\s+/;

function isBlockStart(trimmed: string): boolean {
  return (
    trimmed.startsWith('$$') ||
    HEADING_REGEX.test(trimmed) ||
    trimmed.startsWith('>') ||
    UNORDERED_LIST_REGEX.test(trimmed) ||
    ORDERED_LIST_REGEX.test(trimmed)
  );
}

function slugifyHeading(text: string, index: number): string {
  const base = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base ? `${base}-${index}` : `muc-${index}`;
}

export function extractMarkdownHeadings(markdown: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  const lines = markdown.split(/\r?\n/);
  let idx = 0;

  for (const rawLine of lines) {
    const match = rawLine.trim().match(/^(##|###)\s+(.+)$/);
    if (match) {
      idx += 1;
      const level = match[1] === '##' ? 2 : 3;
      const text = match[2]!.trim();
      headings.push({
        id: slugifyHeading(text, idx),
        level,
        text,
      });
    }
  }

  return headings;
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const startIndex = i;
    const trimmed = lines[i]!.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Display formula block: $$ ... $$
    if (trimmed.startsWith('$$')) {
      if (trimmed.endsWith('$$') && trimmed.length >= 4) {
        blocks.push({
          type: 'display_formula',
          formula: trimmed.slice(2, -2).trim(),
        });
        i += 1;
        continue;
      }

      const formulaLines: string[] = [];
      const firstPart = trimmed.slice(2).trim();
      if (firstPart) formulaLines.push(firstPart);
      i += 1;
      while (i < lines.length && !lines[i]!.trim().endsWith('$$')) {
        formulaLines.push(lines[i]!);
        i += 1;
      }
      if (i < lines.length) {
        const closing = lines[i]!.trim().slice(0, -2).trim();
        if (closing) formulaLines.push(closing);
        i += 1;
      }
      blocks.push({
        type: 'display_formula',
        formula: formulaLines.join('\n').trim(),
      });
      continue;
    }

    // Headings #, ##, ###, ####
    const headingMatch = trimmed.match(HEADING_REGEX);
    if (headingMatch) {
      const level = headingMatch[1]!.length as 1 | 2 | 3 | 4;
      const text = headingMatch[2]!.trim();
      let id: string | undefined;
      if (level === 2 || level === 3) {
        headingCounter += 1;
        id = slugifyHeading(text, headingCounter);
      }
      blocks.push({ type: 'heading', level, text, id });
      i += 1;
      continue;
    }

    // Blockquote -> LabCallout ([!NOTE], [!TIP], [!WARNING])
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('>')) {
        quoteLines.push(lines[i]!.trim().replace(/^>\s?/, ''));
        i += 1;
      }

      const firstLine = quoteLines[0] ?? '';
      let variant: 'lavender' | 'pink' | 'warning' = 'lavender';
      let title = 'Ghi nhớ trọng tâm';
      let bodyLines = quoteLines;

      if (/^\[!TIP\]/i.test(firstLine)) {
        variant = 'pink';
        title = firstLine.replace(/^\[!TIP\]\s*/i, '').trim() || 'Mẹo giải nhanh';
        bodyLines = quoteLines.slice(1);
      } else if (/^\[!WARNING\]/i.test(firstLine)) {
        variant = 'warning';
        title = firstLine.replace(/^\[!WARNING\]\s*/i, '').trim() || 'Lưu ý dễ sai';
        bodyLines = quoteLines.slice(1);
      } else if (/^\[!NOTE\]/i.test(firstLine)) {
        variant = 'lavender';
        title = firstLine.replace(/^\[!NOTE\]\s*/i, '').trim() || 'Định nghĩa & Ghi nhớ';
        bodyLines = quoteLines.slice(1);
      }

      blocks.push({ type: 'callout', variant, title, lines: bodyLines });
      continue;
    }

    // Unordered list
    if (UNORDERED_LIST_REGEX.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && UNORDERED_LIST_REGEX.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(UNORDERED_LIST_REGEX, ''));
        i += 1;
      }
      blocks.push({ type: 'unordered_list', items });
      continue;
    }

    // Ordered list
    if (ORDERED_LIST_REGEX.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && ORDERED_LIST_REGEX.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(ORDERED_LIST_REGEX, ''));
        i += 1;
      }
      blocks.push({ type: 'ordered_list', items });
      continue;
    }

    // Paragraph (accumulate consecutive non-block lines using shared isBlockStart predicate)
    const paragraphLines: string[] = [];
    while (i < lines.length) {
      const candidate = lines[i]!.trim();
      if (!candidate || isBlockStart(candidate)) {
        break;
      }
      paragraphLines.push(candidate);
      i += 1;
    }

    // Hard safeguard: guarantee every iteration consumes at least 1 line
    if (i === startIndex) {
      paragraphLines.push(trimmed);
      i += 1;
    }

    blocks.push({
      type: 'paragraph',
      text: paragraphLines.join(' '),
    });
  }

  return blocks;
}

// Inline parser supporting $...$ KaTeX/mhchem, **bold**, *italic*, and `code`
export function renderInlineChemistry(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\$[^$\n]+\$|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    key += 1;

    if (token.startsWith('$') && token.endsWith('$')) {
      tokens.push(<ChemFormula key={key} formula={token.slice(1, -1)} />);
    } else if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={key} className="font-semibold text-ink">
          {renderInlineChemistry(token.slice(2, -2))}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={key}
          className="rounded-[6px] border border-border bg-surface-pastel/75 px-1.5 py-0.5 font-mono text-[0.88em] text-ink"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={key} className="italic">
          {renderInlineChemistry(token.slice(1, -1))}
        </em>,
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export interface ChemMarkdownProps {
  content: string;
  className?: string;
}

export function ChemMarkdown({ content, className }: ChemMarkdownProps) {
  const elements = useMemo(() => {
    const parsed = parseMarkdownBlocks(content);
    return parsed.map((block, index) => {
      const key = index + 1;

      switch (block.type) {
        case 'display_formula':
          return (
            <div
              key={key}
              className="my-4 rounded-[var(--radius-control)] border border-border-strong/60 bg-surface px-4 py-3 text-center"
            >
              <ChemFormula formula={block.formula} displayMode />
            </div>
          );

        case 'heading':
          if (block.level === 1) {
            return (
              <h1
                key={key}
                className="mt-8 scroll-mt-24 border-b border-border pb-2 text-2xl font-bold tracking-[-0.02em] text-ink first:mt-0"
              >
                {renderInlineChemistry(block.text)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2
                key={key}
                id={block.id}
                className="mt-8 scroll-mt-24 border-b border-border pb-2 text-[1.4rem] font-semibold tracking-[-0.015em] text-ink first:mt-0"
              >
                {renderInlineChemistry(block.text)}
              </h2>
            );
          }
          if (block.level === 3) {
            return (
              <h3
                key={key}
                id={block.id}
                className="mt-6 scroll-mt-24 text-lg font-semibold leading-snug text-ink"
              >
                {renderInlineChemistry(block.text)}
              </h3>
            );
          }
          return (
            <h4 key={key} className="mt-4 text-base font-semibold text-ink">
              {renderInlineChemistry(block.text)}
            </h4>
          );

        case 'callout':
          return (
            <LabCallout key={key} variant={block.variant} title={block.title} className="my-4">
              <div className="space-y-1.5">
                {block.lines.map((qLine, idx) => (
                  <p key={idx}>{renderInlineChemistry(qLine)}</p>
                ))}
              </div>
            </LabCallout>
          );

        case 'unordered_list':
          return (
            <ul
              key={key}
              className="my-3 list-disc space-y-2 pl-5 text-base leading-[1.72] text-ink-body"
            >
              {block.items.map((item, idx) => (
                <li key={idx}>{renderInlineChemistry(item)}</li>
              ))}
            </ul>
          );

        case 'ordered_list':
          return (
            <ol
              key={key}
              className="my-3 list-decimal space-y-2 pl-5 text-base leading-[1.72] text-ink-body"
            >
              {block.items.map((item, idx) => (
                <li key={idx}>{renderInlineChemistry(item)}</li>
              ))}
            </ol>
          );

        case 'paragraph':
          return (
            <p key={key} className="my-3 text-base leading-[1.75] text-ink-body">
              {renderInlineChemistry(block.text)}
            </p>
          );
      }
    });
  }, [content]);

  return <div className={className}>{elements}</div>;
}
