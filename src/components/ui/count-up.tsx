import { useEffect, useRef, useState } from "react";
import { animate } from "framer-motion";

interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function CountUp({
  to,
  from = 0,
  duration = 0.7,
  decimals = 0,
  prefix = "",
  suffix = "",
  className = "",
}: CountUpProps) {
  const [display, setDisplay] = useState(() =>
    from.toFixed(decimals)
  );
  const prevRef = useRef(from);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setDisplay(to.toFixed(decimals));
      prevRef.current = to;
      return;
    }

    const startVal = prevRef.current;
    const controls = animate(startVal, to, {
      duration,
      ease: [0.33, 1, 0.68, 1],
      onUpdate(value) {
        setDisplay(value.toFixed(decimals));
      },
      onComplete() {
        prevRef.current = to;
      },
    });

    return () => controls.stop();
  }, [to, duration, decimals]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {Number(display).toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}
