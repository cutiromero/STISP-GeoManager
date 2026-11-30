import { Fragment, memo, type ReactNode } from "react";
import SafeMath from "./SafeMath";
import { publicLink } from "./hermesLinks";

type CitationRenderer = (ids: number[], label: string) => ReactNode;
type WikiLinkRenderer = (target: string, label: string) => ReactNode;
type InternalLinkResolver = (target: string) => string | undefined;
const httpLinks =
  /(?<!!)\[(?<label>[^\]\n]+)\]\((?<target>(?:https?:\/\/|\/(?!\/))[^()\s<>]+)\)|(?<bare>https?:\/\/[^\s<>()[\]，。；：！？、】）]+)/
    .source;
const localLinks =
  /(?<![\w/:])(?<local>\/(?:api\/compute\/outputs\/\d+\/(?:file|preview)\/|(?:map|compute|business-flows|resources\/(?:catalog|knowledge-base))(?=\?|#))[^\s<>()[\]，。；：！？、】）]*)/
    .source;

function textContent(text: string): string {
  const entities: Record<string, string> = {
    "&lt;": "<",
    "&gt;": ">",
    "&amp;": "&",
  };
  return text.replace(
    /&(?:lt|gt|amp);/g,
    (entity) => entities[entity] ?? entity,
  );
}

// Render a small Markdown subset as React text. No HTML, remote images or code execution.
function inline(
  text: string,
  wikiLink?: WikiLinkRenderer,
  math = false,
  links = false,
  renderCitation?: CitationRenderer,
  resolveInternalLink?: InternalLinkResolver,
): ReactNode[] {
  const output: ReactNode[] = [];
  let cursor = 0;
  const pattern = math
    ? /\\[\\`*_[\]()|$]|\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]|\*\*((?:\\.|[^*\\])+)\*\*|`([^`]+)`|(?<!\\)\$(?!\$)((?:\\.|[^$\\\n])+)\$(?!\$)/g
    : /\\[\\`*_[\]()|$]|\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]|\*\*((?:\\.|[^*\\])+)\*\*|`([^`]+)`/g;
  const alternatives = [pattern.source];
  if (links) alternatives.push(httpLinks);
  if (resolveInternalLink) alternatives.push(localLinks);
  if (renderCitation)
    alternatives.push(
      /[[【]\s*证据\s*(?<references>\d+(?:\s*[,，、;；]\s*\d+)*)\s*[\]】]/
        .source,
    );
  const tokens = new RegExp(alternatives.join("|"), "g");
  for (const match of text.matchAll(tokens)) {
    output.push(textContent(text.slice(cursor, match.index)));
    const link =
      match.groups?.target || match.groups?.bare || match.groups?.local;
    const codeLink = match[4] && resolveInternalLink?.(match[4]);
    output.push(
      link ? (
        <TextLink
          key={`l${match.index}`}
          value={link}
          label={match.groups?.label}
          resolveInternalLink={resolveInternalLink}
        />
      ) : match.groups?.references && renderCitation ? (
        <Fragment key={`r${match.index}`}>
          {renderCitation(
            match.groups.references.split(/[,，、;；]/).map(Number),
            match[0],
          )}
        </Fragment>
      ) : match[0].startsWith("\\") ? (
        match[0].slice(1)
      ) : match[1] ? (
        <Fragment key={`w${match.index}`}>
          {wikiLink ? wikiLink(match[1], match[2] || match[1]) : match[0]}
        </Fragment>
      ) : match[3] ? (
        <strong key={`s${match.index}`}>
          {inline(
            match[3],
            wikiLink,
            math,
            links,
            renderCitation,
            resolveInternalLink,
          )}
        </strong>
      ) : match[4] ? (
        <code key={`c${match.index}`}>
          {codeLink ? (
            <a href={codeLink} target="_blank" rel="noopener noreferrer">
              {match[4]}
            </a>
          ) : (
            match[4]
          )}
        </code>
      ) : (
        <SafeMath key={`m${match.index}`} expression={match[5] ?? ""} />
      ),
    );
    cursor = match.index + match[0].length;
  }
  output.push(textContent(text.slice(cursor)));
  return output;
}

function TextLink({
  value,
  label,
  resolveInternalLink,
}: {
  value: string;
  label?: string;
  resolveInternalLink?: InternalLinkResolver;
}) {
  const target = label ? value : value.replace(/[.,;:!?，。；：！？]+$/, "");
  const suffix = value.slice(target.length);
  const url = target.startsWith("/")
    ? resolveInternalLink?.(target)
    : publicLink(target);
  if (!url) return label ? `[${label}](${value})` : value;
  return (
    <>
      <a href={url} target="_blank" rel="noopener noreferrer">
        {textContent(label ?? target)}
      </a>
      {suffix}
    </>
  );
}

function SafeMarkdown({
  text,
  wikiLink,
  math = false,
  links = false,
  renderCitation,
  resolveInternalLink,
}: {
  text: string;
  wikiLink?: WikiLinkRenderer;
  math?: boolean;
  links?: boolean;
  renderCitation?: CitationRenderer;
  resolveInternalLink?: InternalLinkResolver;
}) {
  const lines = text.split("\n");
  const result: ReactNode[] = [];
  let offset = 0;
  while (lines.length) {
    const line = lines.shift() ?? "";
    const key = `block-${offset}`;
    offset += line.length + 1;
    if (line.startsWith("```")) {
      const code: string[] = [];
      while (lines.length && !lines[0]?.startsWith("```")) {
        const row = lines.shift() ?? "";
        code.push(row);
        offset += row.length + 1;
      }
      const closing = lines.shift();
      offset += closing?.length ?? 0;
      result.push(
        <pre key={key}>
          <code>{code.join("\n")}</code>
        </pre>,
      );
    } else if (math && /^\s*\$\$.*\$\$\s*$/.test(line)) {
      result.push(
        <SafeMath key={key} expression={line.trim().slice(2, -2)} display />,
      );
    } else if (
      math &&
      line.trim() === "$$" &&
      lines.some((row) => row.trim() === "$$")
    ) {
      const formula: string[] = [];
      while (lines.length && lines[0]?.trim() !== "$$") {
        const row = lines.shift() ?? "";
        formula.push(row);
        offset += row.length + 1;
      }
      offset += (lines.shift()?.length ?? 0) + 1;
      result.push(
        <SafeMath key={key} expression={formula.join("\n")} display />,
      );
    } else if (line.includes("|") && /^\s*\|?\s*:?-{3,}/.test(lines[0] ?? "")) {
      const split = (row: string) => {
        const content = row.trim();
        const cells: string[] = [];
        let start = 0;
        for (const match of content.matchAll(
          /\\.|\[\[[^\]\n]+\]\]|`[^`]*`|\|/g,
        )) {
          if (match[0] === "|") {
            cells.push(content.slice(start, match.index).trim());
            start = match.index + 1;
          }
        }
        cells.push(content.slice(start).trim());
        if (content.startsWith("|")) cells.shift();
        if (start === content.length) cells.pop();
        return cells;
      };
      const headers = split(line);
      offset += (lines.shift()?.length ?? 0) + 1;
      const rows: Array<{ key: string; cells: string[] }> = [];
      while (lines[0]?.includes("|")) {
        const row = lines.shift() ?? "";
        rows.push({ key: `row-${offset}`, cells: split(row) });
        offset += row.length + 1;
      }
      const cells = (items: string[], tag: "th" | "td") => {
        let cellOffset = 0;
        return items.map((cell) => {
          const cellKey = `cell-${cellOffset}`;
          cellOffset += cell.length + 1;
          return tag === "th" ? (
            <th key={cellKey}>
              {inline(
                cell,
                wikiLink,
                math,
                links,
                renderCitation,
                resolveInternalLink,
              )}
            </th>
          ) : (
            <td key={cellKey}>
              {inline(
                cell,
                wikiLink,
                math,
                links,
                renderCitation,
                resolveInternalLink,
              )}
            </td>
          );
        });
      };
      result.push(
        <div className="agent-table" key={key}>
          <table>
            <thead>
              <tr>{cells(headers, "th")}</tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>{cells(row.cells, "td")}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^\s*[-*] /.test(line)) {
      const items: Array<{ key: string; text: string }> = [{ key, text: line }];
      while (/^\s*[-*] /.test(lines[0] ?? "")) {
        const row = lines.shift() ?? "";
        items.push({ key: `item-${offset}`, text: row });
        offset += row.length + 1;
      }
      result.push(
        <ul key={key}>
          {items.map((item) => (
            <li key={item.key}>
              {inline(
                item.text.replace(/^\s*[-*] /, ""),
                wikiLink,
                math,
                links,
                renderCitation,
                resolveInternalLink,
              )}
            </li>
          ))}
        </ul>,
      );
    } else if (/^#{1,4} /.test(line)) {
      result.push(
        <h3 key={key}>
          {inline(
            line.replace(/^#+ /, ""),
            wikiLink,
            math,
            links,
            renderCitation,
            resolveInternalLink,
          )}
        </h3>,
      );
    } else if (line.trim()) {
      result.push(
        <p key={key}>
          {inline(
            line,
            wikiLink,
            math,
            links,
            renderCitation,
            resolveInternalLink,
          )}
        </p>,
      );
    }
  }
  return <div className="agent-markdown">{result}</div>;
}
export default memo(SafeMarkdown);
