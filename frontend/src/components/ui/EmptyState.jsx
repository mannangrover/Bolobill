export default function EmptyState({ icon: Icon, title, body, action, className = '' }) {
  return (
    <div role="status" className={`py-10 text-center ${className}`}>
      {Icon && <Icon aria-hidden="true" className="mx-auto h-8 w-8 text-ink-3" />}
      <h3 className="mt-3 text-sm font-medium text-ink">{title}</h3>
      {body && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-3">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
