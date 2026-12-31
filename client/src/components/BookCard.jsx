export default function BookCard({ title, description, image, action }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm">
      <img src={image} alt={title} className="h-48 w-full object-cover" />
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-1 flex-1 text-sm text-gray-600">{description}</p>
        {action && <div className="mt-4">{action}</div>}
      </div>
    </article>
  );
}