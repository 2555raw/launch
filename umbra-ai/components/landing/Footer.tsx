import Link from "next/link";
import { Logo } from "../Logo";

export function Footer() {
  const cols: [string, [string, string][]][] = [
    ["Producto", [["Chat", "/chat"], ["Modelos", "/#modelos"], ["Privacidad", "/privacy"]]],
    ["Desarrolladores", [["Documentación", "/docs"], ["Instalación", "/docs#instalacion"], ["Despliegue", "/docs#despliegue"], ["Arquitectura", "/docs#arquitectura"]]],
    ["Legal", [["Términos", "/terms"], ["Privacidad", "/privacy"]]],
  ];
  return (
    <footer className="mx-auto max-w-[1100px] px-5 pb-10 pt-20 sm:px-8">
      <div className="grid gap-10 sm:grid-cols-[1fr_auto_auto_auto] sm:gap-16">
        <div>
          <Logo className="text-[17px] text-white" />
          <p className="mt-3 max-w-[260px] text-[13px] text-neutral-500">IA privada. Sin memoria, sin historial, local por defecto.</p>
        </div>
        {cols.map(([h, links]) => (
          <div key={h}>
            <div className="text-[13px] font-medium text-white">{h}</div>
            <ul className="mt-3 space-y-2 text-[13px] text-neutral-400">
              {links.map(([l, href]) => (
                <li key={l}><Link href={href} className="hover:text-white">{l}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-6 text-[12px] text-neutral-500">
        <span>© {new Date().getFullYear()} Umbra</span>
        <span>Los nombres y logotipos de modelos y proveedores pertenecen a sus dueños y se muestran solo para indicar compatibilidad.</span>
      </div>
    </footer>
  );
}
