import React, { useEffect, useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface AnimatedContentProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  container?: string | HTMLElement | null;
  distance?: number;
  direction?: "vertical" | "horizontal";
  reverse?: boolean;
  duration?: number;
  ease?: string;
  initialOpacity?: number;
  animateOpacity?: boolean;
  scale?: number;
  threshold?: number;
  delay?: number;
  stagger?: number;
  staggerFrom?: "start" | "end" | "center" | "edges" | "random";
  trigger?: "scroll" | "mount";
  once?: boolean;
  onStart?: () => void;
  onComplete?: () => void;
}

export function AnimatedContent({
  children,
  container,
  distance = 22,
  direction = "vertical",
  reverse = false,
  duration = 0.6,
  ease = "power3.out",
  initialOpacity = 0,
  animateOpacity = true,
  scale = 1,
  threshold = 0.08,
  delay = 0,
  stagger = 0,
  staggerFrom = "start",
  trigger = "scroll",
  once = true,
  onStart,
  onComplete,
  className = "",
  style,
  ...props
}: AnimatedContentProps) {
  const ref = useRef<HTMLDivElement>(null);
  const callbacksRef = useRef({ onStart, onComplete });
  callbacksRef.current = { onStart, onComplete };

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    let scroller: HTMLElement | null = null;
    if (typeof container === "string") {
      scroller = document.querySelector(container);
    } else if (container instanceof HTMLElement) {
      scroller = container;
    } else {
      scroller = document.getElementById("sg-main-scroll");
    }

    const reduce =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    const ctx = gsap.context(() => {
      const targets =
        stagger > 0 && el.children.length ? Array.from(el.children) : [el];
      const horizontal = direction === "horizontal";
      const axis = horizontal ? "x" : "y";
      const sign = reverse ? -1 : 1;

      gsap.set(el, { visibility: "visible" });

      if (reduce) {
        gsap.set(targets, { opacity: 1, x: 0, y: 0, scale: 1 });
        callbacksRef.current.onComplete?.();
        return;
      }

      const from: gsap.TweenVars = {
        [axis]: distance * sign,
        scale,
        opacity: animateOpacity ? initialOpacity : 1,
      };
      const to: gsap.TweenVars = {
        [axis]: 0,
        scale: 1,
        opacity: 1,
        duration,
        ease,
      };

      if (stagger > 0) {
        to.stagger = { each: stagger, from: staggerFrom };
      }

      const tl = gsap.timeline({
        paused: true,
        onStart: () => callbacksRef.current.onStart?.(),
        onComplete: () => {
          callbacksRef.current.onComplete?.();
          gsap.set(targets, { clearProps: "transform" });
        },
      });
      tl.fromTo(targets, from, to, Math.max(delay, 0));

      if (trigger === "mount") {
        tl.play();
        return;
      }

      const start = `top ${(1 - threshold) * 100}%`;
      ScrollTrigger.create({
        trigger: el,
        scroller: scroller ?? undefined,
        start,
        once,
        onEnter: () => tl.play(),
        onLeaveBack: once ? undefined : () => tl.reverse(),
      });
    }, el);

    return () => ctx.revert();
  }, [
    container,
    distance,
    direction,
    reverse,
    duration,
    ease,
    initialOpacity,
    animateOpacity,
    scale,
    threshold,
    delay,
    stagger,
    staggerFrom,
    trigger,
    once,
  ]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ visibility: "hidden", ...style }}
      {...props}
    >
      {children}
    </div>
  );
}

export default AnimatedContent;
