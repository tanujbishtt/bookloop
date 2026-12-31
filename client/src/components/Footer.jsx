import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t bg-gray-50">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-6 text-sm text-gray-600 md:flex-row md:justify-between">
        <p>© {new Date().getFullYear()} BookLoop</p>

        <div className="flex gap-4">
          <Link to="/about">About</Link>
          <Link to="/browse">Browse</Link>
        </div>

        <div className="flex gap-3">
          <a href="#" aria-label="GitHub" className="rounded-full border px-3 py-1">GH</a>
          <a href="#" aria-label="LinkedIn" className="rounded-full border px-3 py-1">in</a>
        </div>
      </div>
    </footer>
  );
}