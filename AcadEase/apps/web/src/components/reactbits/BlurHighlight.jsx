import { useMemo } from "react";
import { useInView, usePrefersReducedMotion } from "./hooks.js";

/**
 * Blur Highlight — a paragraph whose words blur in one after another, then a
 * marker sweeps across the key phrases.
 *
 *   <BlurHighlight
 *     text="Nothing is auto-approved. A human decides what is true."
 *     highlights={["auto-approved", "what is true"]}
 *   />
 */
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, "");

function segment(words, highlights) {
  const phrases = highlights.map((p) => p.split(/\s+/).map(norm));
  const out = [];
  let buf = [];
  let i = 0;
  while (i < words.length) {
    let hit = 0;
    for (const ph of phrases) {
      if (ph.length > hit && ph.every((w, k) => norm(words[i + k] ?? "") === w)) hit = ph.length;
    }
    if (hit) {
      if (buf.length) out.push({ words: buf, mark: false }), (buf = []);
      out.push({ words: words.slice(i, i + hit), mark: true });
      i += hit;
    } else {
      buf.push(words[i]);
      i += 1;
    }
  }
  if (buf.length) out.push({ words: buf, mark: false });
  return out;
}

export default function BlurHighlight({
  text,
  highlights = [],
  as: Tag = "p",
  className = "",
  markColor = "#C6FF4D",
  stagger = 38,
  blur = 10,
}) {
  const [ref, inView] = useInView({ threshold: 0.35 });
  const reduced = usePrefersReducedMotion();
  const show = inView || reduced;

  const segments = useMemo(() => segment(text.split(/\s+/).filter(Boolean), highlights), [text, highlights]);

  let wordIndex = 0;
  return (
    <Tag ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {segments.map((seg, s) => {
          const first = wordIndex;
          const spans = seg.words.map((w) => {
            const idx = wordIndex++;
            return (
              <span
                key={idx}
                className="inline-block"
                style={{
                  opacity: show ? 1 : 0,
                  filter: show ? "blur(0px)" : `blur(${blur}px)`,
                  transform: show ? "none" : "translateY(0.35em)",
                  transition: reduced
                    ? "none"
                    : "opacity 700ms ease, filter 700ms ease, transform 700ms cubic-bezier(.2,.8,.2,1)",
                  transitionDelay: `${idx * stagger}ms`,
                }}
              >
                {w}
                {"\u00a0"}
              </span>
            );
          });
          if (!seg.mark) return <span key={s}>{spans}</span>;
          return (
            <mark
              key={s}
              className="text-inherit"
              style={{
                background: `linear-gradient(${markColor}, ${markColor}) no-repeat 0 88% / ${show ? "100%" : "0%"} 0.5em`,
                color: "inherit",
                boxDecorationBreak: "clone",
                WebkitBoxDecorationBreak: "clone",
                transition: reduced ? "none" : "background-size 750ms cubic-bezier(.2,.8,.2,1)",
                transitionDelay: `${(first + seg.words.length) * stagger + 150}ms`,
              }}
            >
              {spans}
            </mark>
          );
        })}
      </span>
    </Tag>
  );
}
