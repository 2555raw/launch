import Section from "../../components/Section";
import Glyph from "../../components/Glyph";
import SwapWidget from "../../swap/SwapWidget";

const POINTS = [
  { icon: "code/git-branch", title: "Best route, live", text: "Every quote is priced across DEXs and bridges at the moment you ask." },
  { icon: "identity/shield-check", title: "Non-custodial", text: "Your keys never leave your wallet. You sign every step yourself." },
  { icon: "code/server", title: "Six networks", text: "Ethereum, Base, Arbitrum, Optimism, Polygon and BNB Chain." },
];

/** Swap and bridge section: copy on the left, the working widget on the right. */
export default function Trade() {
  return (
    <Section
      id="trade"
      eyebrow="Swap & bridge"
      title={<>Move any token,<br />on any chain.</>}
      lead="Connect the wallet you already use, pick two tokens and sign. Routing runs on LI.FI; Kite adds no fee."
    >
      <div className="k-trade">
        <ul className="k-trade__points">
          {POINTS.map((p) => (
            <li key={p.title}>
              <Glyph name={p.icon} size={20} />
              <div>
                <strong>{p.title}</strong>
                <p>{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <SwapWidget />
      </div>
    </Section>
  );
}
