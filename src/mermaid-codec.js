const COLUMN_COLORS = ["#64748b", "#2563eb", "#16a34a", "#9333ea", "#d97706", "#0891b2"];

function sanitizeId(rawId, usedIds) {
    let base = String(rawId || "k")
        .replace(/[^A-Za-z0-9_]/g, "_")
        .replace(/^(\d)/, "k_$1");
    if (!base) base = "k";
    let candidate = base;
    let suffix = 2;
    while (usedIds.has(candidate)) {
        candidate = `${base}_${suffix++}`;
    }
    usedIds.add(candidate);
    return candidate;
}

function escapeBracketLabel(text) {
    return String(text ?? "")
        .replace(/[\r\n]+/g, " ")
        .replace(/\[/g, "(")
        .replace(/\]/g, ")")
        .trim();
}

function escapeQuoted(text) {
    return String(text ?? "").replace(/\\/g, "\\\\").replace(/"/g, "\\\"").trim();
}

function toMermaidPriority(p) {
    const v = String(p || "").toLowerCase();
    if (v === "high") return "High";
    if (v === "low") return "Low";
    return null; // Mermaid kanban default is normal/medium
}

function fromMermaidPriority(p) {
    const v = String(p || "").toLowerCase();
    if (v.includes("high")) return "high";
    if (v.includes("low")) return "low";
    return "medium";
}

function parseMetadata(metaStr) {
    const out = {};
    const re = /([A-Za-z0-9_]+)\s*:\s*(?:"([^"]*)"|'([^']*)'|([^,}\s]+))/g;
    let m;
    while ((m = re.exec(metaStr)) !== null) {
        out[m[1]] = m[2] ?? m[3] ?? m[4] ?? "";
    }
    return out;
}

/**
 * Exports a VisuallyJS Kanban JSON snapshot (`model.exportData()`)
 * to Mermaid `kanban` syntax.
 */
export function exportMermaid(json) {
    const groups = Array.isArray(json?.groups) ? json.groups : [];
    const nodes = Array.isArray(json?.nodes) ? json.nodes : [];

    const usedIds = new Set();
    const lines = ["kanban"];

    const nodesByGroup = new Map();
    for (const n of nodes) {
        if (!n.group) continue;
        if (!nodesByGroup.has(n.group)) nodesByGroup.set(n.group, []);
        nodesByGroup.get(n.group).push(n);
    }

    for (const col of groups) {
        const colId = sanitizeId(col.id, usedIds);
        const title = escapeBracketLabel(col.title || col.name || col.id);
        lines.push(`  ${colId}[${title}]`);

        const cards = (nodesByGroup.get(col.id) || []).sort(
            (a, b) => (a.order ?? 0) - (b.order ?? 0)
        );
        for (const card of cards) {
            const cardId = sanitizeId(card.id, usedIds);
            const label = escapeBracketLabel(card.name || card.title || card.id);
            const metaParts = [];
            if (card.assignee) metaParts.push(`assigned: "${escapeQuoted(card.assignee)}"`);
            const mPrio = toMermaidPriority(card.priority);
            if (mPrio) metaParts.push(`priority: "${mPrio}"`);
            if (card.tag) metaParts.push(`ticket: "${escapeQuoted(card.tag)}"`);
            const metaSuffix = metaParts.length > 0 ? `@{ ${metaParts.join(", ")} }` : "";
            lines.push(`    ${cardId}[${label}]${metaSuffix}`);
        }
    }

    return lines.join("\n") + "\n";
}

/**
 * Parses Mermaid `kanban` syntax into a VisuallyJS Kanban JSON dataset
 * `{ groups, nodes }`.
 */
export function importMermaid(text) {
    const rawLines = String(text ?? "").split(/\r?\n/);
    const warnings = [];
    const groups = [];
    const nodes = [];

    let startIdx = 0;
    while (startIdx < rawLines.length && rawLines[startIdx].trim() === "") startIdx++;
    if (rawLines[startIdx]?.trim() === "---") {
        const endFm = rawLines.findIndex((l, idx) => idx > startIdx && l.trim() === "---");
        if (endFm > startIdx) startIdx = endFm + 1;
    }

    let columnIndent = null;
    let currentColumn = null;
    let colSeq = 1;
    let cardSeq = 1;
    const cardOrderByCol = new Map();

    const parseItem = (trimmed, fallbackPrefix, nextSeq) => {
        let meta = {};
        let main = trimmed;
        const metaMatch = trimmed.match(/@\{([\s\S]*)\}\s*$/);
        if (metaMatch) {
            meta = parseMetadata(metaMatch[1]);
            main = trimmed.slice(0, metaMatch.index).trim();
        }
        const bracketMatch = main.match(/^([A-Za-z0-9_-]+)\s*\[([\s\S]*)\]$/);
        if (bracketMatch) {
            return { id: bracketMatch[1].trim(), title: bracketMatch[2].trim(), meta };
        }
        return { id: `${fallbackPrefix}${nextSeq()}`, title: main, meta };
    };

    for (let i = startIdx; i < rawLines.length; i++) {
        const raw = rawLines[i].replace(/\t/g, "  ");
        const trimmed = raw.trim();
        if (!trimmed || trimmed.startsWith("%%") || /^kanban$/i.test(trimmed)) {
            continue;
        }
        const indent = raw.search(/\S/);
        if (columnIndent === null || indent <= columnIndent) {
            columnIndent = indent;
            const { id, title } = parseItem(trimmed, "col", () => colSeq++);
            currentColumn = {
                id,
                title: title || id,
                description: "",
                color: COLUMN_COLORS[groups.length % COLUMN_COLORS.length],
                wipLimit: 0
            };
            groups.push(currentColumn);
            cardOrderByCol.set(currentColumn.id, 0);
        } else if (currentColumn) {
            const { id, title, meta } = parseItem(trimmed, "item", () => cardSeq++);
            const order = cardOrderByCol.get(currentColumn.id) || 0;
            cardOrderByCol.set(currentColumn.id, order + 1);
            nodes.push({
                id,
                name: title || id,
                group: currentColumn.id,
                order,
                priority: fromMermaidPriority(meta.priority),
                tag: meta.ticket || "",
                assignee: meta.assigned || "",
                description: ""
            });
        } else {
            warnings.push(`Line ${i + 1}: card declared before any column`);
        }
    }

    return {
        data: { groups, nodes },
        warnings
    };
}
