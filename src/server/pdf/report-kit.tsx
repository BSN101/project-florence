import "server-only";

import { Font, StyleSheet, Text, View } from "@react-pdf/renderer";

// Formal documents do not hyphenate words across lines.
Font.registerHyphenationCallback((word) => [word]);

export type ReportColumn<T> = { label: string; width: string; align?: "right"; value: (row: T) => string };

/**
 * Shared formal report parts (FL-045, FL-046): Helvetica, black on white, rows never split, headers
 * repeat on continuation pages. Spacing scales with `fontSize`; `margin` is the page margin in points.
 * Helvetica is the PDF built-in Arial is metric-compatible with (Arial itself cannot be bundled).
 * shortcut: built-in Helvetica covers Latin-1 (incl. ñ, é) only; embed a TTF if names need other scripts.
 */
export function createReportPdfKit({ fontSize, margin, cellFontSize = fontSize }: {
  fontSize: number;
  margin: number;
  cellFontSize?: number;
}) {
  const k = fontSize / 12;
  const pt = (n: number) => Math.round(n * k);
  const s = StyleSheet.create({
    page: {
      fontFamily: "Helvetica",
      fontSize,
      color: "#000000",
      backgroundColor: "#ffffff",
      paddingTop: margin,
      paddingBottom: margin,
      paddingHorizontal: margin,
    },
    bold: { fontFamily: "Helvetica-Bold" },
    header: { alignItems: "center", marginBottom: pt(18) },
    institution: { fontFamily: "Helvetica-Bold", letterSpacing: 1 },
    title: { fontFamily: "Helvetica-Bold", fontSize: pt(14), marginTop: 4 },
    rule: { borderBottomWidth: 1, borderBottomColor: "#000000", marginBottom: pt(14) },
    detailRow: { flexDirection: "row", marginBottom: pt(3) },
    detailLabel: { width: pt(130), fontFamily: "Helvetica-Bold" },
    detailValue: { flex: 1 },
    sectionGap: { height: pt(18) },
    sectionTitle: { fontFamily: "Helvetica-Bold", marginBottom: pt(6) },
    headRow: { flexDirection: "row", borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: "#000000" },
    row: { flexDirection: "row", borderTopWidth: 0.25, borderColor: "#000000" },
    lastRow: { borderBottomWidth: 0.75 },
    totalRow: { flexDirection: "row", borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: "#000000" },
    cell: { paddingVertical: pt(3), paddingRight: pt(6), fontSize: cellFontSize },
    right: { textAlign: "right" },
    empty: { fontFamily: "Helvetica-Oblique" },
    // On the content, not the page: an inherited lineHeight hides react-pdf page-number text.
    // Points, since a unitless lineHeight on a View over-spaces lines.
    content: { lineHeight: `${Math.round(fontSize * 1.33)}pt` },
    footer: { position: "absolute", bottom: margin / 2, left: margin, right: margin, fontSize: pt(9) },
  });

  /** Informational notice and page number on every page; render as the Page's first children. */
  function Footer() {
    return (
      <>
        <Text style={s.footer} fixed>Informational record only. Not a certified document.</Text>
        <Text
          style={[s.footer, { textAlign: "right" }]}
          fixed
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
        />
      </>
    );
  }

  function Header({ institution, title, period }: { institution: string; title: string; period: string }) {
    return (
      <>
        <View style={s.header}>
          <Text style={s.institution}>{institution}</Text>
          <Text style={s.title}>{title}</Text>
          <Text>{period}</Text>
        </View>
        <View style={s.rule} />
      </>
    );
  }

  function Detail({ label, value }: { label: string; value: string }) {
    return (
      <View style={s.detailRow}>
        <Text style={s.detailLabel}>{label}</Text>
        <Text style={s.detailValue}>{value}</Text>
      </View>
    );
  }

  function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
      <>
        {/* The gap is a sibling, not a margin: react-pdf only moves a title with minPresenceAhead
            to the next page when something precedes it in the same parent. The body gets its own
            View so a table's repeating header only covers the pages the table is on. */}
        <View style={s.sectionGap} />
        <Text style={s.sectionTitle} minPresenceAhead={pt(120)}>{title}</Text>
        <View>{children}</View>
      </>
    );
  }

  function Table<T extends { id: string }>({ columns, rows, empty, total }: {
    columns: ReportColumn<T>[];
    rows: readonly T[];
    empty: string;
    /** Bold closing row, one string per column. */
    total?: string[];
  }) {
    if (rows.length === 0) return <Text style={s.empty}>{empty}</Text>;
    const cell = (c: ReportColumn<T>, text: string, bold = false) => (
      <Text key={c.label + c.width} style={[s.cell, bold ? s.bold : {}, c.align === "right" ? s.right : {}, { width: c.width }]}>
        {text}
      </Text>
    );
    return (
      <>
        <View style={s.headRow} fixed wrap={false}>
          {columns.map((c) => cell(c, c.label, true))}
        </View>
        {rows.map((row, i) => (
          <View
            key={row.id}
            style={[s.row, i === 0 ? { borderTopWidth: 0 } : {}, i === rows.length - 1 && !total ? s.lastRow : {}]}
            wrap={false}
          >
            {columns.map((c) => cell(c, c.value(row)))}
          </View>
        ))}
        {total && (
          <View style={s.totalRow} wrap={false}>
            {columns.map((c, i) => cell(c, total[i] ?? "", true))}
          </View>
        )}
      </>
    );
  }

  /** Label and value rows, for period totals. */
  function SummaryTable({ rows }: { rows: [string, string][] }) {
    return (
      <View>
        {rows.map(([label, value], i) => (
          <View
            key={label}
            style={[s.row, i === 0 ? { borderTopWidth: 0.75 } : {}, i === rows.length - 1 ? s.lastRow : {}]}
            wrap={false}
          >
            <Text style={[s.cell, { width: "55%", fontSize }]}>{label}</Text>
            <Text style={[s.cell, s.right, { width: "20%", fontSize }]}>{value}</Text>
          </View>
        ))}
      </View>
    );
  }

  return { s, Footer, Header, Detail, Section, Table, SummaryTable };
}
