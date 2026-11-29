const inlineMarkdownSyntax = new Set("&<>\\`*_[]{}()!|~");
const headingMarkdownSyntax = new Set("#");

function characterEntity(character) {
  return `&#${character.codePointAt(0)};`;
}

function normalizeInline(value) {
  return String(value).replace(/\r\n?/gu, "\n").replaceAll("\n", " ");
}

function neutralizeAutolinks(value) {
  return value
    .replace(/\b(?:https?:\/\/|www\.)\S+/giu, (candidate) =>
      candidate.replace(/[.:@]/gu, characterEntity),
    )
    .replace(/\b\S+@\S+\.\S+\b/gu, (candidate) =>
      candidate.replace(/[.@]/gu, characterEntity),
    );
}

function escapeMarkdown(value, contextSyntax = new Set()) {
  const escaped = [...normalizeInline(value)]
    .map((character) =>
      inlineMarkdownSyntax.has(character) || contextSyntax.has(character)
        ? characterEntity(character)
        : character,
    )
    .join("")
    .replace(/^(\s*\d{1,9})\./u, (_, prefix) => `${prefix}${characterEntity(".")}`)
    .replace(/^([ \t]*)([#>+-])/u, (_, whitespace, marker) =>
      `${whitespace}${characterEntity(marker)}`,
    )
    .replace(/^[ \t]+/u, (whitespace) => [...whitespace].map(characterEntity).join(""));
  return neutralizeAutolinks(escaped);
}

export function escapeMarkdownText(value) {
  return escapeMarkdown(value);
}

export function escapeMarkdownHeading(value) {
  return escapeMarkdown(value, headingMarkdownSyntax);
}

export function escapeMarkdownHtmlText(value) {
  return escapeMarkdownText(value);
}

export function escapeMarkdownTableCell(value) {
  return escapeMarkdownText(value);
}

export function renderMarkdownCodeSpan(value) {
  const content = normalizeInline(value);
  const longestRun = Math.max(0, ...[...content.matchAll(/`+/gu)].map((match) => match[0].length));
  const delimiter = "`".repeat(Math.max(1, longestRun + 1));
  const padding = content.startsWith("`") || content.endsWith("`") ||
    (content.startsWith(" ") && content.endsWith(" ")) ? " " : "";
  return `${delimiter}${padding}${content}${padding}${delimiter}`;
}

export function renderMarkdownFence(value, language = "text") {
  const content = String(value).replace(/\r\n?/gu, "\n");
  const longestRun = Math.max(0, ...[...content.matchAll(/`+/gu)].map((match) => match[0].length));
  const delimiter = "`".repeat(Math.max(3, longestRun + 1));
  const safeLanguage = String(language).replace(/[^A-Za-z0-9_-]/gu, "");
  return `${delimiter}${safeLanguage}\n${content}\n${delimiter}`;
}
