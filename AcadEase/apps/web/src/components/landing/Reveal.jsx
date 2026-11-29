import { useInView, usePrefersReducedMotion } from "../reactbits/hooks.js";

/** Fades/lifts its children in when scrolled into view, and adds `is-in` so
 *  descendant marker strokes (`.landing-draw`) start drawing. */
export default function Reveal({ as: Tag = "div", delay = 0, y = 22, className = "", style, children, ...rest }) {
  const [ref, inView] = useInView({ threshold: 0.12 });
  const reduced = usePrefersReducedMotion();
  const show = inView || reduced;
  return (
    <Tag
      ref={ref}
      className={`${show ? "is-in" : ""} ${className}`}
      style={{
        opacity: show ? 1 : 0,
        transform: show ? "none" : `translateY(${y}px)`,
        transition: reduced ? "none" : "opacity 0.8s ease, transform 0.8s cubic-bezier(.2,.8,.2,1)",
        transitionDelay: `${delay}ms`,
        ...style,
      }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
