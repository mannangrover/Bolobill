// Semantic data table. `columns` is an array of { key, label, numeric? } (or
// plain strings). `rows === undefined/null` renders a skeleton; an empty array
// renders `empty` (string or node). Numeric columns right-align with
// tabular figures so digits line up vertically.

function normalize(columns) {
  return columns.map((c) => (typeof c === 'string' ? { key: c, label: c } : c));
}

export function Th({ children, numeric = false, className = '' }) {
  return (
    <th
      scope="col"
      className={`pb-2 pr-4 text-left text-xs font-medium text-ink-3 last:pr-0 ${numeric ? 'text-right' : ''} ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, numeric = false, className = '' }) {
  return (
    <td
      className={`py-2.5 pr-4 align-top text-sm text-ink-2 last:pr-0 ${numeric ? 'text-right tabular-nums text-ink' : ''} ${className}`}
    >
      {children}
    </td>
  );
}

export function Tr({ children, className = '' }) {
  return <tr className={`border-t border-line ${className}`}>{children}</tr>;
}

export function Table({ caption, columns, rows, renderRow, empty = 'Nothing here yet.', skeletonRows = 4 }) {
  const cols = normalize(columns);

  if (rows === undefined || rows === null) {
    return (
      <div className="overflow-x-auto" aria-busy="true">
        <table className="w-full">
          <caption className="sr-only">{caption} — loading…</caption>
          <thead>
            <tr>
              {cols.map((c) => (
                <Th key={c.key} numeric={c.numeric}>
                  {c.label}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody className="animate-pulse">
            {Array.from({ length: skeletonRows }, (_, i) => (
              <tr key={`skeleton-${i}`} className="border-t border-line">
                {cols.map((c) => (
                  <td key={c.key} className="py-3 pr-4 last:pr-0">
                    <div className={`h-3 rounded-xs bg-surface-2 ${c.numeric ? 'ml-auto w-16' : 'w-24 max-w-full'}`} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (rows.length === 0) {
    return typeof empty === 'string' ? (
      <p role="status" className="py-8 text-center text-sm text-ink-3">
        {empty}
      </p>
    ) : (
      empty
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {cols.map((c) => (
              <Th key={c.key} numeric={c.numeric}>
                {c.label}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>{rows.map(renderRow)}</tbody>
      </table>
    </div>
  );
}
