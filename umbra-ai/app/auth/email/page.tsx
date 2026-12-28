import { Suspense } from "react";
import { ConfirmEmail } from "./ConfirmEmail";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#090807] px-5 text-white">
      <Suspense>
        <ConfirmEmail />
      </Suspense>
    </main>
  );
}
