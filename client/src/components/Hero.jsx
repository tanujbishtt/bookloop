import { Link } from "react-router-dom";

export default function Hero() {
  return (
    <section className="bg-emerald-50 px-4 py-16 text-center md:py-24">
      <h1 className="mx-auto max-w-2xl text-3xl font-bold text-gray-900 md:text-5xl">
        Old books, new readers
      </h1>
      <p className="mx-auto mt-4 max-w-xl text-gray-600">
        Buy, sell and exchange second-hand books with students on your campus.
      </p>
      <Link
        to="/browse"
        className="mt-8 inline-block rounded-lg bg-emerald-600 px-6 py-3 font-semibold text-white hover:bg-emerald-700"
      >
        Browse books
      </Link>
    </section>
  );
}