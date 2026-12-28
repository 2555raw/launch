"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "../Logo";
import { useApp } from "../AppState";

export function Nav({ signedIn }: { signedIn: boolean }) {
  const { openLogin } = useApp();
  const [open, setOpen] = useState(false);
  const links = [
    ["Producto", "/#producto"],
    ["Modelos", "/#modelos"],
    ["Privacidad", "/privacy"],
    ["Desarrolladores", "/docs"],
  ];
  return (
    <header className="relative z-20 mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-5 sm:px-8">
      <Link href="/" className="text-[19px] text-white" aria-label="Umbra, inicio"><Logo /></Link>
      <nav className="hidden items-center gap-7 text-[14px] text-neutral-200 md:flex" aria-label="Principal">
        {links.map(([l, h]) => (
          <Link key={h} href={h} className="transition hover:text-white">{l}</Link>
        ))}
        <span className="h-4 w-px bg-white/15" />
        {signedIn ? (
          <Link href="/chat" className="rounded-lg bg-white/[0.08] px-3 py-1.5 font-medium text-white transition hover:bg-white/[0.14]">Abrir chat</Link>
        ) : (
          <>
            <button onClick={openLogin} className="transition hover:text-white">Iniciar sesión</button>
            <button onClick={openLogin} className="rounded-lg bg-white/[0.08] px-3 py-1.5 font-medium text-white backdrop-blur transition hover:bg-white/[0.14]">Probar Umbra</button>
          </>
        )}
      </nav>
      <button className="rounded-lg p-2 text-white md:hidden" aria-label="Menú" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <div className="absolute inset-x-3 top-[64px] z-30 rounded-2xl border border-white/10 bg-[#0d0d0d]/95 p-2 backdrop-blur md:hidden">
          {links.map(([l, h]) => (
            <Link key={h} href={h} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-[15px] text-neutral-200 hover:bg-white/5">{l}</Link>
          ))}
          {signedIn ? (
            <Link href="/chat" className="mt-1 block rounded-lg bg-white px-3 py-2.5 text-center text-[15px] font-medium text-black">Abrir chat</Link>
          ) : (
            <button onClick={() => { setOpen(false); openLogin(); }} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-[15px] font-medium text-black">Probar Umbra</button>
          )}
        </div>
      )}
    </header>
  );
}
