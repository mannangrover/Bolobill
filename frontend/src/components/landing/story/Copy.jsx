export default function Copy({ title, body }) {
  return (
    <div className="mt-8 text-center">
      <h3 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h3>
      {body && <p className="mx-auto mt-2 max-w-md text-ink-2">{body}</p>}
    </div>
  );
}
