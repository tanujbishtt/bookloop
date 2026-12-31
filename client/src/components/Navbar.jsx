import { useState } from "react";
import { Link, NavLink } from "react-router-dom";

const links = [
  { name: "Home", path: "/" },
  { name: "Browse", path: "/browse" },
  { name: "About", path: "/about" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  const linkClass = ({ isActive }) =>
    isActive ? "font-semibold text-emerald-700" : "text-gray-600 hover:text-gray-900";

  return (
    <header className="border-b bg-white">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-xl font-bold text-emerald-700">
          BookLoop
        </Link>

        <div className="hidden gap-6 md:flex">
          {links.map((link) => (
            <NavLink key={link.path} to={link.path} className={linkClass}>
              {link.name}
            </NavLink>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <Link to="/login" aria-label="Profile" className="rounded-full border p-2">
            👤
          </Link>
          <button onClick={() => setOpen(!open)} aria-label="Menu" className="text-2xl md:hidden">
            {open ? "✕" : "☰"}
          </button>
        </div>
      </nav>

      {open && (
        <div className="flex flex-col gap-3 border-t px-4 py-3 md:hidden">
          {links.map((link) => (
            <NavLink key={link.path} to={link.path} className={linkClass} onClick={() => setOpen(false)}>
              {link.name}
            </NavLink>
          ))}
        </div>
      )}
    </header>
  );
}