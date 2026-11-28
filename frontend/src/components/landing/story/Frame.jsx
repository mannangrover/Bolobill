// The card every scene is drawn on — the product's own surface, so the story
// looks like the thing it describes.
export default function Frame({ children }) {
  return <div className="mx-auto w-full max-w-md rounded-md border border-line bg-surface p-5 sm:p-6">{children}</div>;
}
