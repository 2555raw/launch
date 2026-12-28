import { Aurora } from "@/components/Aurora";
import { Nav } from "@/components/landing/Nav";
import { HeroComposer } from "@/components/landing/HeroComposer";
import { ModelsRow } from "@/components/landing/ModelsRow";
import { Section } from "@/components/landing/Sections";
import { PrivacyInspector } from "@/components/landing/PrivacyInspector";
import { FilesArt, ModelPickerArt, WipeArt } from "@/components/landing/Illustrations";
import { RunLocally } from "@/components/landing/RunLocally";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getSessionUser();
  const signedIn = Boolean(user);
  return (
    <main className="relative overflow-x-hidden bg-[#090807]">
      <div className="relative min-h-[100svh]">
        <Aurora variant="hero" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#090807]" />
        <Nav signedIn={signedIn} />
        <div className="relative z-10 mx-auto flex max-w-[1280px] flex-col items-center px-5 pb-28 pt-[9vh] text-center sm:pt-[13vh]">
          <h1 className="text-[46px] font-semibold leading-[1.02] tracking-tightest text-white sm:text-[68px] lg:text-[76px]">
            Chats privados,
            <br />
            modelos líderes.
          </h1>
          <p className="mt-6 text-[16px] text-white/90 sm:text-[17px]">IA sin memoria y sin historial. Local por defecto, externa solo si tú la activas.</p>
          <div className="mt-8 w-full">
            <HeroComposer signedIn={signedIn} />
          </div>
        </div>
      </div>

      <div className="relative z-10 -mt-10 pb-24">
        <ModelsRow />
      </div>

      <div id="producto" className="space-y-28 pb-28">
        <Section
          id="comprueba"
          title="Comprueba la privacidad tú mismo."
          sub="La mayoría de herramientas te piden que confíes."
          captions={[
            ["Privado.", "La base de datos solo tiene tablas de acceso. Ninguna puede guardar un mensaje."],
            ["Sin memoria.", "Cada chat empieza de cero y desaparece al cerrar la pestaña."],
            ["Verificable.", "Esta tarjeta lee el esquema y los logs reales del servidor."],
          ]}
        >
          <PrivacyInspector />
        </Section>

        <Section
          title="Elige dónde se ejecuta."
          sub="Local por defecto, externo solo si tú lo activas."
          captions={[
            ["Privado.", "Con «Privado» activado, el servidor rechaza cualquier modelo que no corra en tu máquina o tu red."],
            ["Directo.", "Respuestas francas, sin sermones ni rodeos."],
            ["Intercambiable.", "Motor integrado, Ollama, cualquier API compatible con OpenAI o Claude."],
          ]}
        >
          <ModelPickerArt />
        </Section>

        <Section
          title="Lee tus archivos."
          sub="Y los olvida al terminar."
          captions={[
            ["Texto y código.", "Se leen en tu navegador y viajan dentro del mensaje."],
            ["PDF.", "Se extrae el texto en la memoria del servidor; nunca se escribe en disco."],
            ["Imágenes.", "Con modelos que admiten visión."],
          ]}
        >
          <FilesArt />
        </Section>

        <Section
          id="borrar"
          title="Bórralo todo."
          sub="Un botón, y no queda nada."
          captions={[
            ["Sesión.", "Detiene las respuestas en curso, borra la sesión y la cookie."],
            ["Navegador.", "Pide al navegador que limpie caché y almacenamiento del sitio."],
            ["Cuenta.", "También puedes eliminar tu cuenta por completo."],
          ]}
        >
          <WipeArt />
        </Section>

        <section className="mx-auto grid max-w-[1100px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[1.25fr_1fr]">
          <RunLocally />
          <div>
            <h2 className="text-[30px] font-semibold leading-[1.12] tracking-[-0.035em] text-white sm:text-[40px]">
              Ejecútalo en tu máquina.
              <br />
              <span className="text-neutral-400">Un modelo, un comando.</span>
            </h2>
            <p className="mt-4 text-[14px] leading-relaxed text-neutral-400">
              <strong className="text-white">Código abierto.</strong> Instálalo en tu ordenador o en tu servidor. Con un modelo local, ni una palabra sale de tu equipo.
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-[13.5px]">
              <a href="/docs#instalacion" className="font-semibold text-white hover:underline">Instalación →</a>
              <a href="/docs#despliegue" className="font-semibold text-white hover:underline">Despliegue →</a>
            </div>
          </div>
        </section>

        <FinalCta signedIn={signedIn} />
      </div>
      <Footer />
    </main>
  );
}
