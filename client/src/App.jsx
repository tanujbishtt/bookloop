import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 p-8">
        <h1 className="text-3xl font-bold">BookLoop</h1>
      </main>
      <Footer />
    </div>
  );
}