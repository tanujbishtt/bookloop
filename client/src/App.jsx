import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Hero from "./components/Hero";
import BookCard from "./components/BookCard";

const books = [
  { id: 1, title: "Data Structures", description: "Lightly used, few highlights. ₹250" },
  { id: 2, title: "Operating Systems", description: "Good condition, no torn pages. ₹300" },
  { id: 3, title: "Discrete Maths", description: "Open to exchange. ₹200" },
];

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="mb-6 text-2xl font-bold">Recently listed</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {books.map((book) => (
              <BookCard
                key={book.id}
                title={book.title}
                description={book.description}
                image={`https://placehold.co/400x300?text=Book+${book.id}`}
                action={
                  <button className="w-full rounded-lg border border-emerald-600 py-2 text-emerald-700">
                    View details
                  </button>
                }
              />
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}