import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#090807] text-center text-white">
      <div>
        <h1 className="text-[40px] font-semibold tracking-[-0.03em]">404</h1>
        <p className="mt-2 text-neutral-400">Esta página no existe.</p>
        <Link href="/" className="mt-6 inline-block rounded-lg bg-white px-4 py-2 text-[14px] font-medium text-black">Volver al inicio</Link>
      </div>
    </main>
  );
}
