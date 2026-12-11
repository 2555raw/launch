const PARTNERS = [
  { name: "React", logo: "/brand/react.svg" },
  { name: "Vue", logo: "/brand/vuejs.svg" },
  { name: "Svelte", logo: "/brand/svelte.svg" },
  { name: "Astro", logo: "/brand/astro.svg" },
  { name: "Next.js", logo: "/brand-logos/nextjs.svg" },
  { name: "TypeScript", logo: "/brand-logos/typescript.svg" },
  { name: "Tailwind CSS", logo: "/brand-logos/tailwindcss.svg" },
  { name: "Flutter", logo: "/brand/flutter.svg" },
  { name: "JavaScript", logo: "/brand/javascript.svg" },
  { name: "VS Code", logo: "/brand/vscode.svg" },
  { name: "Figma", logo: "/brand/figma.svg" },
  { name: "MCP", logo: "/brand/mcp.svg" },
];

/** Endless logo strip of the frameworks the set ships for. */
export default function Partners() {
  const row = PARTNERS.map((p) => (
    <li key={p.name} className="k-partner">
      <img src={p.logo} alt="" width={22} height={22} />
      <span>{p.name}</span>
    </li>
  ));
  return (
    <div className="w-[95vw] max-w-[1440px] md:w-[90vw] 2xl:w-[85vw] 2xl:max-w-[1800px] col-start-2 flex flex-col k-partners">
      <p className="k-partners__label">Works with the tools you already use</p>
      <div className="k-marquee" aria-label="Supported frameworks">
        <ul className="k-marquee__track">{row}</ul>
        <ul className="k-marquee__track" aria-hidden="true">
          {row}
        </ul>
      </div>
    </div>
  );
}
