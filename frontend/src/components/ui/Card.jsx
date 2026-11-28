// A flat surface with a hairline border. Header is optional; when present the
// title is an <h2> so page structure stays navigable for screen readers.
export default function Card({ title, subtitle, actions, children, className = '', as: Tag = 'section', headingId }) {
  const hasHeader = title || actions;
  return (
    <Tag
      aria-labelledby={title && headingId ? headingId : undefined}
      className={`rounded-md border border-line bg-surface p-5 sm:p-6 ${className}`}
    >
      {hasHeader && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {title && (
              <h2 id={headingId} className="text-base font-semibold text-ink">
                {title}
              </h2>
            )}
            {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-none items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}
