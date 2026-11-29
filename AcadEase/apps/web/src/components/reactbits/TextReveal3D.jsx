import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./hooks.js";

/**
 * 3D Text Reveal — lines of text sit on a cylinder that turns as you scroll
 * through the section. The line facing you is sharp; the rest tip away and fade.
 *
 *   <TextReveal3D lines={["Nothing is auto-approved.", <>A human decides <em>what is true</em>.</>]} />
 *
 * Renders a tall section (scrollPerLine vh per line) with a sticky viewport.
 */
export default function TextReveal3D({
  lines,
  step = 34, // degrees between neighbouring lines
  radius = 320, // px — cylinder radius
  perspective = 1400,
  scrollPerLine = 65, // vh of scrolling per line
  className = "",
  lineClassName = "",
  children, // optional overlay (eyebrow, progress…) drawn above the cylinder
}) {
  const outerRef = useRef(null);
  const lineRefs = useRef([]);
  const reduced = usePrefersReducedMotion();
  const n = lines.length;

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = outerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      const active = p * (n - 1);
      lineRefs.current.forEach((node, i) => {
        if (!node) return;
        const t = i - active;
        const abs = Math.abs(t);
        node.style.transform = `rotateX(${-t * step}deg) translateZ(${radius}px)`;
        node.style.opacity = String(Math.max(0, 1 - abs * 0.55) ** 1.4);
        node.style.filter = abs < 0.05 ? "none" : `blur(${Math.min(abs, 2) * 1.6}px)`;
        node.style.visibility = abs > 2.6 ? "hidden" : "visible";
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [n, step, radius, reduced]);

  if (reduced) {
    return (
      <div className={`flex flex-col items-center gap-6 py-24 text-center ${className}`}>
        {lines.map((line, i) => (
          <p key={i} className={lineClassName}>
            {line}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div ref={outerRef} style={{ height: `${n * scrollPerLine + 100}vh` }} className="relative">
      <div className={`sticky top-0 h-screen overflow-hidden ${className}`} style={{ perspective }}>
        <div
          className="absolute inset-0"
          style={{ transformStyle: "preserve-3d", transform: `translateZ(${-radius}px)` }}
        >
          {lines.map((line, i) => (
            <div
              key={i}
              ref={(node) => (lineRefs.current[i] = node)}
              className={`absolute inset-0 flex items-center justify-center px-6 text-center ${lineClassName}`}
              style={{ backfaceVisibility: "hidden", willChange: "transform, opacity, filter" }}
            >
              <p className="max-w-5xl">{line}</p>
            </div>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}
