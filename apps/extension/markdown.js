function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInline(text) {
  let out = escapeHtml(text);
  // Inline code
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic
  out = out.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>");
  return out;
}

function parseTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line) {
  const trimmed = line.trim();
  if (!trimmed.includes("-")) return false;
  const cells = parseTableRow(trimmed);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function isTableLine(line) {
  const trimmed = line.trim();
  return trimmed.includes("|") && parseTableRow(trimmed).length >= 2;
}

/**
 * Lightweight, XSS-safe Markdown renderer tailored for VidInsights study notebooks.
 * Supports headings, lists, blockquotes, tables, fenced code/Mermaid blocks, and Q&A flip-cards.
 */
export function renderMarkdown(markdown) {
  if (!markdown) return "";

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      html.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      html.push("</ol>");
      inOl = false;
    }
  };

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      closeLists();
      i++;
      continue;
    }

    // Fenced code blocks (including ```mermaid)
    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      closeLists();
      const lang = (fenceMatch[1] || "").toLowerCase();
      const codeLines = [];
      i++;
      let closed = false;
      while (i < lines.length) {
        if (lines[i].trim() === "```") {
          closed = true;
          i++;
          break;
        }
        codeLines.push(lines[i]);
        i++;
      }

      const code = codeLines.join("\n").trim();
      if (lang === "mermaid") {
        if (!closed) {
          html.push(
            `<div class="nb-diagram nb-diagram-pending"><div class="nb-diagram-status">Drawing diagram…</div></div>`
          );
        } else if (code) {
          const encoded = encodeURIComponent(code);
          html.push(
            `<div class="nb-diagram" data-mermaid="${encoded}">` +
              `<div class="nb-diagram-toolbar">` +
                `<span class="nb-diagram-label">Visual Diagram</span>` +
                `<button type="button" class="nb-zoom-btn" title="Expand diagram">Expand</button>` +
              `</div>` +
              `<div class="nb-diagram-canvas"><div class="nb-diagram-status">Rendering diagram…</div></div>` +
            `</div>`
          );
        }
      } else {
        html.push(
          `<pre class="nb-code-block"><code>${escapeHtml(code)}</code></pre>`
        );
      }
      continue;
    }

    // Markdown tables
    if (isTableLine(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      closeLists();
      const headers = parseTableRow(line);
      i += 2; // Skip header & separator
      const rows = [];
      while (i < lines.length && lines[i].trim() && isTableLine(lines[i])) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }

      const thead = `<thead><tr>${headers
        .map((h) => `<th>${formatInline(h)}</th>`)
        .join("")}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows
            .map(
              (row) =>
                `<tr>${headers
                  .map((_, colIdx) => `<td>${formatInline(row[colIdx] || "")}</td>`)
                  .join("")}</tr>`
            )
            .join("")}</tbody>`
        : "";

      html.push(`<div class="nb-table-wrap"><table class="nb-table">${thead}${tbody}</table></div>`);
      continue;
    }

    // Interactive Q&A flip-cards:
    // - **Q:** Question?
    //   **A:** Answer.
    const qaMatch = line.match(/^(?:[-*•]\s+)?\*\*Q:\*\*\s*(.+)$/i);
    if (qaMatch) {
      closeLists();
      const question = qaMatch[1].trim();
      let answer = "";

      // Check if answer is on the next non-empty line
      let nextIdx = i + 1;
      while (nextIdx < lines.length && !lines[nextIdx].trim()) {
        nextIdx++;
      }
      if (nextIdx < lines.length) {
        const ansMatch = lines[nextIdx].trim().match(/^(?:[-*•]\s+)?\*\*A:\*\*\s*(.+)$/i);
        if (ansMatch) {
          answer = ansMatch[1].trim();
          i = nextIdx + 1;
        } else {
          i++;
        }
      } else {
        i++;
      }

      if (answer) {
        html.push(
          `<details class="nb-qa">` +
            `<summary class="nb-qa-q"><span class="nb-qa-tag">Q</span><span>${formatInline(question)}</span></summary>` +
            `<div class="nb-qa-a"><span class="nb-qa-tag nb-qa-tag-a">A</span><span>${formatInline(answer)}</span></div>` +
          `</details>`
        );
      } else {
        html.push(
          `<div class="nb-qa nb-qa-loading"><div class="nb-qa-q"><span class="nb-qa-tag">Q</span><span>${formatInline(question)}</span></div></div>`
        );
      }
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      closeLists();
      html.push("<hr />");
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      closeLists();
      const level = headingMatch[1].length;
      const rawHeading = headingMatch[2].replace(/^🔹\s*/, "").trim();
      const numberedMatch = rawHeading.match(/^(\d+)\.\s*(.*)$/);
      if (numberedMatch) {
        const num = numberedMatch[1].padStart(2, "0");
        const titleHtml = formatInline(numberedMatch[2]);
        html.push(
          `<h${level} class="nb-heading"><span class="nb-num">${num}</span><span class="nb-title">${titleHtml}</span></h${level}>`
        );
      } else {
        html.push(`<h${level}>${formatInline(rawHeading)}</h${level}>`);
      }
      i++;
      continue;
    }

    // Blockquotes
    const quoteMatch = line.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      closeLists();
      html.push(`<blockquote>${formatInline(quoteMatch[1])}</blockquote>`);
      i++;
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^[-*•]\s+(.*)$/);
    if (ulMatch) {
      if (inOl) {
        html.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        html.push("<ul>");
        inUl = true;
      }
      html.push(`<li>${formatInline(ulMatch[1])}</li>`);
      i++;
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        html.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        html.push("<ol>");
        inOl = true;
      }
      html.push(`<li>${formatInline(olMatch[1])}</li>`);
      i++;
      continue;
    }

    closeLists();
    html.push(`<p>${formatInline(line)}</p>`);
    i++;
  }

  closeLists();
  return html.join("\n");
}

function serializeInline(node) {
  if (node.nodeType === 3) {
    return node.nodeValue || "";
  }
  if (node.nodeType !== 1) return "";
  const tag = node.tagName.toLowerCase();
  if (node.classList.contains("nb-num") || node.classList.contains("nb-qa-tag")) {
    return "";
  }
  if (tag === "br") return " ";

  let inner = "";
  for (const child of node.childNodes) {
    inner += serializeInline(child);
  }
  if (!inner) return "";

  if (tag === "strong" || tag === "b") return `**${inner}**`;
  if (tag === "em" || tag === "i") return `*${inner}*`;
  if (tag === "code") return `\`${inner}\``;
  return inner;
}

/**
 * Converts edited Study Notes DOM back into clean Markdown so diagrams, tables,
 * Q&A cards, Copy, .md export, and history stay in sync with in-place edits.
 */
export function domToMarkdown(root) {
  const blocks = [];

  for (const child of root.childNodes) {
    if (child.nodeType === 3) {
      const text = (child.nodeValue || "").trim();
      if (text) blocks.push(text);
      continue;
    }
    if (child.nodeType !== 1) continue;

    const tag = child.tagName.toLowerCase();

    // Preserved Mermaid diagram
    if (child.classList.contains("nb-diagram")) {
      const encoded = child.getAttribute("data-mermaid");
      if (encoded) {
        const code = decodeURIComponent(encoded);
        blocks.push(`\`\`\`mermaid\n${code}\n\`\`\``);
      }
      continue;
    }

    // Fenced code block
    if (tag === "pre") {
      const code = child.textContent || "";
      blocks.push(`\`\`\`\n${code.trimEnd()}\n\`\`\``);
      continue;
    }

    // Table
    if (child.classList.contains("nb-table-wrap") || tag === "table") {
      const table = tag === "table" ? child : child.querySelector("table");
      if (table) {
        const headerCells = Array.from(table.querySelectorAll("thead th")).map((th) =>
          serializeInline(th).replace(/\|/g, "\\|").trim()
        );
        const bodyRows = Array.from(table.querySelectorAll("tbody tr")).map((tr) =>
          Array.from(tr.querySelectorAll("td")).map((td) =>
            serializeInline(td).replace(/\|/g, "\\|").trim()
          )
        );
        if (headerCells.length > 0) {
          const lines = [
            `| ${headerCells.join(" | ")} |`,
            `| ${headerCells.map(() => "---").join(" | ")} |`,
            ...bodyRows.map((row) => `| ${row.join(" | ")} |`),
          ];
          blocks.push(lines.join("\n"));
        }
      }
      continue;
    }

    // Q&A flip-card
    if (child.classList.contains("nb-qa")) {
      const qEl = child.querySelector(".nb-qa-q");
      const aEl = child.querySelector(".nb-qa-a");
      const qText = qEl ? serializeInline(qEl).trim() : "";
      const aText = aEl ? serializeInline(aEl).trim() : "";
      if (qText && aText) {
        blocks.push(`- **Q:** ${qText}\n  **A:** ${aText}`);
      } else if (qText) {
        blocks.push(`- **Q:** ${qText}`);
      }
      continue;
    }

    // Headings
    if (/^h[1-4]$/.test(tag)) {
      const level = Number(tag[1]);
      const prefix = "#".repeat(level);
      if (child.classList.contains("nb-heading")) {
        const numRaw = child.querySelector(".nb-num")?.textContent?.trim() || "";
        const num = numRaw ? String(parseInt(numRaw, 10) || numRaw) : "";
        const titleEl = child.querySelector(".nb-title");
        const titleText = (titleEl ? serializeInline(titleEl) : serializeInline(child)).trim();
        if (titleText) {
          blocks.push(num ? `${prefix} 🔹 ${num}. ${titleText}` : `${prefix} ${titleText}`);
        }
      } else {
        const text = serializeInline(child).trim();
        if (text) blocks.push(`${prefix} ${text}`);
      }
      continue;
    }

    // Blockquote
    if (tag === "blockquote") {
      const text = serializeInline(child).trim();
      if (text) blocks.push(`> ${text}`);
      continue;
    }

    // Lists
    if (tag === "ul" || tag === "ol") {
      const items = Array.from(child.querySelectorAll(":scope > li"))
        .map((li, idx) => {
          const text = serializeInline(li).trim();
          if (!text) return null;
          return tag === "ol" ? `${idx + 1}. ${text}` : `- ${text}`;
        })
        .filter(Boolean);
      if (items.length) blocks.push(items.join("\n"));
      continue;
    }

    if (tag === "hr") {
      blocks.push("---");
      continue;
    }

    // Paragraph or div created by Enter while editing
    const text = serializeInline(child).trim();
    if (text) blocks.push(text);
  }

  return blocks.join("\n\n");
}
