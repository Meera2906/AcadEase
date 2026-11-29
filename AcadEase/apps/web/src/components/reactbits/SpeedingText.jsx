import { useEffect, useRef, useState } from "react";
import { useInView, usePrefersReducedMotion } from "./hooks.js";

/**
 * Speeding Text — a number that races to its value. The faster it changes the
 * more it smears vertically; it snaps sharp as it settles. Hover to replay.
 *
 *   <SpeedingText value={640} suffix="+" className="font-display text-7xl" />
 */
export default function SpeedingText({
  value,
  from = 0,
  duration = 1900,
  decimals = 0,
  prefix = "",
  suffix = "",
  maxBlur = 8,
  replayOnHover = true,
  className = "",
}) {
  const [ref, inView] = useInView({ threshold: 0.4 });
  const reduced = usePrefersReducedMotion();
  const innerRef = useRef(null);
  const [display, setDisplay] = useState(reduced ? value : from);
  const [run, setRun] = useState(0);
  const runningRef = useRef(false);

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    let start;
    runningRef.current = true;
    const tick = (now) => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4); // easeOutQuart
      const speed = Math.pow(1 - t, 3); // its derivative, normalised to 0…1
      setDisplay(from + (value - from) * eased);
      const el = innerRef.current;
      if (el) {
        el.style.filter = speed > 0.02 ? `blur(${(speed * maxBlur).toFixed(2)}px)` : "none";
        el.style.transform = speed > 0.02 ? `scaleY(${1 + speed * 0.2}) translateY(${(-speed * 3).toFixed(2)}px)` : "none";
        el.style.textShadow = speed > 0.05 ? `0 ${(-speed * 14).toFixed(1)}px ${(speed * 10).toFixed(1)}px currentColor` : "none";
      }
      if (t < 1) raf = requestAnimationFrame(tick);
      else runningRef.current = false;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      runningRef.current = false;
    };
  }, [inView, value, from, duration, maxBlur, reduced, run]);

  const text = `${prefix}${Number(display).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}${suffix}`;

  return (
    <span
      ref={ref}
      className={`inline-block ${className}`}
      onMouseEnter={() => replayOnHover && !runningRef.current && inView && setRun((r) => r + 1)}
    >
      <span className="sr-only">{`${prefix}${value.toLocaleString()}${suffix}`}</span>
      <span
        ref={innerRef}
        aria-hidden="true"
        className="inline-block origin-bottom tabular-nums will-change-transform"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {text}
      </span>
    </span>
  );
}
