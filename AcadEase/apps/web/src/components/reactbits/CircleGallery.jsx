import { useCallback, useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./hooks.js";

/**
 * Circle Gallery — cards sit on a big wheel whose top arc is on screen. Drag
 * (or flick) to spin it; it keeps its momentum and glides to a stop. Arrow keys
 * nudge it, and it drifts slowly while idle.
 *
 *   <CircleGallery items={[{ id: "a", node: <Card/> }, …]} />
 *
 * Items can be any React node — they are not limited to images.
 */
const norm180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

export default function CircleGallery({
  items,
  itemWidth = 252,
  itemHeight = 320,
  height = 500,
  autoSpin = 0.035, // degrees per frame while idle (0 to disable)
  className = "",
  label = "Gallery — drag to spin",
}) {
  const wrapRef = useRef(null);
  const itemRefs = useRef([]);
  const reduced = usePrefersReducedMotion();
  const s = useRef({ rot: 0, vel: 0, dragging: false, lastX: 0, lastT: 0, hover: false, W: 1000, R: 700 });
  const n = items.length;

  const layout = useCallback(() => {
    const st = s.current;
    const topY = itemHeight / 2 + 34;
    const cy = topY + st.R;
    const cx = st.W / 2;
    for (let i = 0; i < n; i++) {
      const node = itemRefs.current[i];
      if (!node) continue;
      const a = st.rot + (i * 360) / n;
      const rad = (a * Math.PI) / 180;
      const x = cx + st.R * Math.sin(rad) - itemWidth / 2;
      const y = cy - st.R * Math.cos(rad) - itemHeight / 2;
      const dist = Math.abs(norm180(a));
      const scale = 1 - Math.min(dist, 90) / 420;
      node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${a.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      node.style.opacity = dist > 80 ? "0" : String(Math.min(1, 1.35 - dist / 70));
      node.style.zIndex = String(Math.round(100 - dist));
      node.style.pointerEvents = dist > 60 ? "none" : "auto";
    }
  }, [n, itemWidth, itemHeight]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      s.current.W = el.clientWidth;
      // Radius follows the item count so neighbours sit ~one card-width apart.
      s.current.R = Math.max(380, (n * (itemWidth + 56)) / (2 * Math.PI));
      layout();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const tick = (now) => {
      const dt = Math.min(48, now - last) / 16.667;
      last = now;
      const st = s.current;
      if (!st.dragging) {
        st.rot += st.vel * dt;
        st.vel *= Math.pow(0.95, dt);
        if (Math.abs(st.vel) < 0.01) {
          st.vel = 0;
          if (!st.hover && !reduced) st.rot += autoSpin * dt;
        }
      }
      layout();
      raf = visible ? requestAnimationFrame(tick) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(el);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [layout, autoSpin, reduced, n, itemWidth]);

  const onPointerDown = (e) => {
    const st = s.current;
    st.dragging = true;
    st.vel = 0;
    st.lastX = e.clientX;
    st.lastT = performance.now();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    const st = s.current;
    if (!st.dragging) return;
    const now = performance.now();
    const dx = e.clientX - st.lastX;
    const deg = ((dx / st.R) * 180) / Math.PI;
    st.rot += deg;
    const frames = Math.max(0.5, (now - st.lastT) / 16.667);
    st.vel = st.vel * 0.5 + (deg / frames) * 0.5;
    st.lastX = e.clientX;
    st.lastT = now;
  };
  const onPointerUp = (e) => {
    const st = s.current;
    if (!st.dragging) return;
    st.dragging = false;
    if (performance.now() - st.lastT > 90) st.vel = 0; // held still before release → no fling
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const onKeyDown = (e) => {
    if (e.key === "ArrowLeft") s.current.vel -= 2.2;
    if (e.key === "ArrowRight") s.current.vel += 2.2;
  };

  return (
    <div
      ref={wrapRef}
      role="group"
      aria-label={label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerEnter={() => (s.current.hover = true)}
      onPointerLeave={() => (s.current.hover = false)}
      onKeyDown={onKeyDown}
      className={`relative cursor-grab select-none overflow-hidden outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-signal/40 ${className}`}
      style={{
        height,
        touchAction: "pan-y",
        WebkitMaskImage: "linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent)",
        maskImage: "linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent)",
      }}
    >
      {items.map((item, i) => (
        <div
          key={item.id ?? i}
          ref={(node) => (itemRefs.current[i] = node)}
          className="absolute left-0 top-0 will-change-transform"
          style={{ width: itemWidth, height: itemHeight }}
        >
          {item.node}
        </div>
      ))}
    </div>
  );
}
