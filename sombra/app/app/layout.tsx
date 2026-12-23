import Nav from "@/components/Nav";
import Footer from "@/components/Footer";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav app />
      <main className="app-main">
        <div className="wrap">{children}</div>
      </main>
      <Footer />
    </>
  );
}
