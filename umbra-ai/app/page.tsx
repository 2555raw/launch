import { config } from "@/lib/config";
import { Aurora } from "@/components/Aurora";
import { AuroraCurtains } from "@/components/AuroraCurtains";
import { ContractAddress } from "@/components/landing/ContractAddress";
import { Nav } from "@/components/landing/Nav";
import { HeroComposer } from "@/components/landing/HeroComposer";
import { ModelsRow } from "@/components/landing/ModelsRow";
import { Section } from "@/components/landing/Sections";
import { PrivacyInspector } from "@/components/landing/PrivacyInspector";
import { FilesArt, ModelPickerArt, WipeArt } from "@/components/landing/Illustrations";
import { RunLocally } from "@/components/landing/RunLocally";
import { ChainCard } from "@/components/landing/ChainCard";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { getSessionUser } from "@/lib/session";
import { getT } from "@/lib/i18n/server";
import { SoonPage } from "@/components/soon/SoonPage";
import { cookies } from "next/headers";
import { PREVIEW_COOKIE, isPreview } from "@/lib/preview";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (config.comingSoon && !(await isPreview((await cookies()).get(PREVIEW_COOKIE)?.value))) return <SoonPage />;
  const user = await getSessionUser();
  const signedIn = Boolean(user);
  const t = await getT();
  return (
    <main className="relative overflow-x-hidden bg-black">
      <div className="relative min-h-[100svh]">
        <Aurora variant="hero" className="opacity-60 [mask-image:linear-gradient(180deg,#000_55%,transparent_92%)]" />
        <AuroraCurtains className="[filter:blur(14px)_saturate(1.15)] [mask-image:linear-gradient(180deg,transparent_0%,#000_25%,#000_70%,transparent_96%)]" />
        <Nav signedIn={signedIn} social={config.social} />
        <div className="relative z-10 mx-auto flex max-w-[1280px] flex-col items-center px-5 pb-28 pt-[9vh] text-center sm:pt-[13vh]">
          <h1 className="text-[40px] font-semibold leading-[1.02] tracking-tightest text-white sm:text-[56px] lg:text-[64px]">
            {t("Private chats,")}
            <br />
            {t("leading models.")}
          </h1>
          <p className="mt-5 text-[15px] text-white/90 sm:text-[16px]">{t("AI with no memory and no history. Local by default, external only if you turn it on.")}</p>
          {config.token.address && (
            <div className="mt-5">
              <ContractAddress address={config.token.address} symbol={config.token.symbol || undefined} />
            </div>
          )}
          <div className="mt-8 w-full">
            <HeroComposer signedIn={signedIn} />
          </div>
        </div>
      </div>

      <div className="relative z-10 -mt-10 pb-24">
        <ModelsRow />
      </div>

      <div id="product" className="relative space-y-28 pb-28">
        <Section
          id="verify"
          title={t("Check the privacy yourself.")}
          sub={t("Most tools ask you to trust them.")}
          captions={[
            [t("Private."), t("The database only has sign-in tables and a message counter. None of them can hold a message.")],
            [t("No memory."), t("Every chat starts from zero and disappears when you close the tab.")],
            [t("Verifiable."), t("This card reads the server's real schema and logs.")],
          ]}
        >
          <PrivacyInspector />
        </Section>

        <Section
          id="chain"
          title={t("Built for Robinhood Chain.")}
          sub={t("Your wallet is your account.")}
          captions={[
            [t("Sign in."), t("Sign a message with any EVM wallet. The server checks the signature itself: no transaction, no gas, no contract.")],
            [t("Token gate."), t("Optionally, only wallets holding a token on Robinhood Chain can get in. The balance is read live from the chain.")],
            [t("Private."), t("Only a keyed hash of your address is stored. Balances are read on demand and never saved.")],
          ]}
        >
          <ChainCard />
        </Section>

        <Section
          title={t("Choose where it runs.")}
          sub={t("Local by default, external only if you turn it on.")}
          captions={[
            [t("Private."), t("With “Private” on, the server refuses any model that does not run on your machine or your network.")],
            [t("Direct."), t("Frank answers, no lectures, no hedging.")],
            [t("Swappable."), t("Built-in engine, Ollama, any OpenAI-compatible API, or Claude.")],
          ]}
        >
          <ModelPickerArt />
        </Section>

        <Section
          title={t("Reads your files.")}
          sub={t("And forgets them when it is done.")}
          captions={[
            [t("Text and code."), t("Read in your browser and sent inside the message.")],
            [t("PDF."), t("Text is extracted in the server's memory; never written to disk.")],
            [t("Images."), t("With models that support vision.")],
          ]}
        >
          <FilesArt />
        </Section>

        <Section
          id="wipe"
          title={t("Wipe it all.")}
          sub={t("One button, and nothing is left.")}
          captions={[
            [t("Session."), t("Stops running answers, deletes the session and the cookie.")],
            [t("Browser."), t("Asks the browser to clear the site's cache and storage.")],
            [t("Account."), t("You can also delete your account entirely.")],
          ]}
        >
          <WipeArt />
        </Section>

        <section className="mx-auto grid max-w-[1100px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[1.25fr_1fr]">
          <RunLocally />
          <div>
            <h2 className="text-[26px] font-semibold leading-[1.12] tracking-[-0.035em] text-white sm:text-[34px]">
              {t("Run it on your machine.")}
              <br />
              <span className="text-neutral-400">{t("One model, one command.")}</span>
            </h2>
            <p className="mt-4 text-[14px] leading-relaxed text-neutral-400">
              <strong className="text-white">{t("Open source.")}</strong> {t("Install it on your computer or your server. With a local model, not a single word leaves your machine.")}
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-[13.5px]">
              <a href="/docs#install" className="font-semibold text-white hover:underline">{t("Install")} →</a>
              <a href="/docs#deploy" className="font-semibold text-white hover:underline">{t("Deploy")} →</a>
            </div>
          </div>
        </section>

        <FinalCta signedIn={signedIn} />
      </div>
      <div className="relative"><Footer /></div>
    </main>
  );
}
