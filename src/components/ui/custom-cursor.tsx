import { useEffect, useRef, useState } from "react";

const CLICKABLE_SELECTOR =
  'a[href], button:not(:disabled), [role="button"]:not([aria-disabled="true"]), select:not(:disabled), summary, [data-clickable="true"], tr.cursor-pointer';

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const noHover = window.matchMedia("(hover: none)").matches;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (coarsePointer || noHover || reducedMotion) {
      setEnabled(false);
      document.documentElement.classList.remove("has-custom-cursor");
      return;
    }

    setEnabled(true);
    document.documentElement.classList.add("has-custom-cursor");

    const pos = { x: -100, y: -100, scale: 1 };
    const target = { x: -100, y: -100, scale: 1 };
    let visible = false;
    let rafId = 0;

    const updateTransform = () => {
      const el = dotRef.current;
      if (!el) return;
      el.style.opacity = visible ? "1" : "0";
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${pos.scale.toFixed(3)})`;
    };

    const tick = () => {
      pos.x += (target.x - pos.x) * 0.28;
      pos.y += (target.y - pos.y) * 0.28;
      pos.scale += (target.scale - pos.scale) * 0.22;
      updateTransform();

      if (
        Math.abs(target.x - pos.x) > 0.1 ||
        Math.abs(target.y - pos.y) > 0.1 ||
        Math.abs(target.scale - pos.scale) > 0.01
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        pos.x = target.x;
        pos.y = target.y;
        pos.scale = target.scale;
        updateTransform();
        rafId = 0;
      }
    };

    const wake = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!visible) {
        pos.x = e.clientX;
        pos.y = e.clientY;
        visible = true;
      }
      target.x = e.clientX;
      target.y = e.clientY;

      const hit =
        e.target instanceof Element &&
        Boolean(e.target.closest(CLICKABLE_SELECTOR));
      target.scale = hit ? 1.65 : 1;

      wake();
    };

    const onMouseLeave = () => {
      visible = false;
      updateTransform();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.documentElement.classList.remove("has-custom-cursor");
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      ref={dotRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[9999] h-[11px] w-[11px] rounded-full bg-[#A855F7] opacity-0 will-change-transform"
    />
  );
}
