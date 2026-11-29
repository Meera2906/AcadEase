import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./hooks.js";

/**
 * Text Morph — cycles through words letter by letter. Letters the two words
 * share glide to their new position; the rest blur out / blur in.
 *
 *   <TextMorph words={["document", "applicant", "signature"]} className="text-6xl font-display" />
 *
 * Positions are measured from the DOM, so it works with any font and letter-spacing.
 */
let uid = 0;

// Longest common subsequence → which letters can be re-used between two words.
function lcsPairs(a, b) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

export default function TextMorph({
  words,
  interval = 2600,
  duration = 700,
  className = "",
  letterClassName = "",
  paused = false,
}) {
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef(null);
  const measureRef = useRef(null);
  const lettersRef = useRef([]);
  const indexRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [letters, setLetters] = useState([]);
  const [width, setWidth] = useState(0);
  const dur = reduced ? 0 : duration;

  // Measure with a hidden DOM span that inherits the exact font, so kerning and
  // letter-spacing match what is rendered. A letter's x is (width up to and
  // including it) − (its own width), which keeps pair kerning intact.
  const measure = useCallback((word) => {
    const m = measureRef.current;
    if (!m) return { xs: [], w: 0 };
    const width = (t) => {
      m.textContent = t;
      return m.getBoundingClientRect().width;
    };
    const chars = [...word];
    const xs = chars.map((ch, i) => width(chars.slice(0, i + 1).join("")) - width(ch));
    return { xs, w: width(word) };
  }, []);

  const apply = useCallback(
    (word, instant = false) => {
      const { xs, w } = measure(word);
      const chars = [...word];
      const prev = lettersRef.current.filter((l) => l.phase !== "exit");
      const pairs = lcsPairs(prev.map((l) => l.ch), chars);
      const fromB = new Map(pairs.map(([a, b]) => [b, a]));
      const usedA = new Set(pairs.map(([a]) => a));

      const next = chars.map((ch, j) =>
        fromB.has(j)
          ? { ...prev[fromB.get(j)], x: xs[j], phase: "live" }
          : { id: ++uid, ch, x: xs[j], phase: instant ? "live" : "enter" }
      );
      const exiting = instant ? [] : prev.filter((_, i) => !usedA.has(i)).map((l) => ({ ...l, phase: "exit" }));

      lettersRef.current = [...next, ...exiting];
      setLetters(lettersRef.current);
      setWidth(w);

      if (!instant) {
        // Two frames later the "enter" letters flip to "live" so the CSS transition runs.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            lettersRef.current = lettersRef.current.map((l) => (l.phase === "enter" ? { ...l, phase: "live" } : l));
            setLetters(lettersRef.current);
          })
        );
        setTimeout(() => {
          lettersRef.current = lettersRef.current.filter((l) => l.phase !== "exit");
          setLetters(lettersRef.current);
        }, dur + 60);
      }
    },
    [measure, dur]
  );

  // First paint (and again once web fonts have loaded, so measurements are right).
  useLayoutEffect(() => {
    apply(words[0], true);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) apply(words[indexRef.current], true);
    });
    const onResize = () => apply(words[indexRef.current], true);
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (paused || reduced || words.length < 2) return;
    const t = setInterval(() => {
      const next = (indexRef.current + 1) % words.length;
      indexRef.current = next;
      setIndex(next);
      apply(words[next]);
    }, interval);
    return () => clearInterval(t);
  }, [paused, reduced, interval, words, apply]);

  const ease = "cubic-bezier(.65,0,.35,1)";
  return (
    <span
      ref={rootRef}
      className={`relative inline-block whitespace-nowrap ${className}`}
      style={{
        width: width || undefined,
        height: "1.2em",
        lineHeight: 1.2,
        verticalAlign: "top",
        transition: `width ${dur}ms ${ease}`,
      }}
    >
      <span className="sr-only">{words[index]}</span>
      <span ref={measureRef} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 whitespace-pre" />
      <span aria-hidden="true" className="absolute inset-0">
        {letters.map((l) => (
          <span
            key={l.id}
            className={`absolute left-0 top-0 ${letterClassName}`}
            style={{
              transform: `translate3d(${l.x}px, ${l.phase === "enter" ? "0.45em" : l.phase === "exit" ? "-0.45em" : "0"}, 0)`,
              opacity: l.phase === "live" ? 1 : 0,
              filter: l.phase === "live" ? "blur(0px)" : "blur(6px)",
              transition: `transform ${dur}ms ${ease}, opacity ${dur * 0.7}ms ease, filter ${dur * 0.7}ms ease`,
            }}
          >
            {l.ch}
          </span>
        ))}
      </span>
    </span>
  );
}
