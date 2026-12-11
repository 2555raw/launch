import { useEffect } from "react";
import gsap from "gsap";

// Machine motion for the hero illustration: the R sinks into its housing and comes back up, and the
// rocket's nose cone is lifted on three rods and lowered again. One looping timeline drives both, so
// they stay in step; it pauses off screen and does not run for reduced-motion users.
const R_DEPTH = 17; // svg units: about 80% of the R's extrusion, so its top face stays at the rim
const TIP_LIFT = 12; // svg units: the gap opened between the nose cone and the neck
const EASE = "power2.inOut";

export function useMachineMotion() {
  useEffect(() => {
    const svg = [...document.querySelectorAll<SVGSVGElement>("svg")].find((s) => s.getAttribute("viewBox") === "0 0 764 584");
    if (!svg) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = svg.querySelector(".runeR");
    const tip = svg.querySelector(".rocketTip");
    const back = svg.querySelector(".rocketNeckBack");
    const rods = [...svg.querySelectorAll<SVGLineElement>(".rocketRod")];
    if (!r || !tip || !back || rods.length === 0) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ repeat: -1, defaults: { ease: EASE } });
      // Rods and the back of the neck rim follow the nose cone's height. The back arc sits about six
      // units above the rim, so it only shows once the cone's base has cleared it.
      const y1 = rods.map((rod) => Number(rod.getAttribute("y1")));
      const follow = () => {
        const up = -Number(gsap.getProperty(tip, "y"));
        rods.forEach((rod, i) => rod.setAttribute("y2", String(y1[i] - up)));
        (back as SVGElement).style.opacity = String(Math.min(1, Math.max(0, (up - 6.5) / 3)));
      };
      const lift = (to: number, at: number, dur: number) => tl.to(tip, { y: -to, duration: dur, onUpdate: follow }, at);
      // R down, the tip follows a beat later; a short hold; R up, tip comes down; a short hold.
      tl.to(r, { y: R_DEPTH, duration: 1.7 }, 0.5);
      lift(TIP_LIFT, 0.9, 1.7);
      tl.to(r, { y: 0, duration: 1.7 }, 3.3);
      lift(0, 3.7, 1.7);
      tl.to({}, { duration: 0.6 }, 5.4);

      const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tl.play() : tl.pause()));
      io.observe(svg);
      return () => io.disconnect();
    });
    return () => ctx.revert();
  }, []);
}
