import { useEffect, useRef } from "react";

export function useHorizontalScroll<T extends HTMLElement>(enabled: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const row = ref.current;
    if (!enabled || !row) return;

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const events = new AbortController();
    const options = { signal: events.signal };
    let timer: number;
    let pointer: { id: number; x: number; left: number } | undefined;
    let mouseInside = false;
    let dragging = false;
    let suppressClick = false;

    const pause = () => {
      row.scrollTo({ left: row.scrollLeft, behavior: "instant" });
      schedule();
    };

    function schedule() {
      window.clearTimeout(timer);
      if (!motion.matches && !document.hidden)
        timer = window.setTimeout(advance, 4000);
    }

    const advance = () => {
      if (pointer || mouseInside || row.querySelector(":focus-visible")) {
        schedule();
        return;
      }

      const limit = row.scrollWidth - row.clientWidth;
      if (limit > 1) {
        const rtl = getComputedStyle(row).direction === "rtl";
        const sign = rtl ? -1 : 1;
        const offset = Math.max(0, sign * row.scrollLeft);
        const bounds = row.getBoundingClientRect();
        const start = rtl ? bounds.right : bounds.left;
        const padding = parseFloat(getComputedStyle(row).paddingInlineStart);
        // In RTL, advancing toward inline-end moves the cards to the right.
        const next = Array.from(row.children).find((item) => {
          const box = item.getBoundingClientRect();
          return sign * ((rtl ? box.right : box.left) - start) > padding + 1;
        });
        const box = next?.getBoundingClientRect();
        const step = box
          ? sign * ((rtl ? box.right : box.left) - start) - padding
          : limit - offset;
        row.scrollTo({
          left: offset >= limit - 1 ? 0 : sign * Math.min(limit, offset + step),
          behavior: "smooth",
        });
      }
      schedule();
    };

    row.addEventListener(
      "pointerdown",
      (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        suppressClick = false;
        dragging = false;
        pointer = {
          id: event.pointerId,
          x: event.clientX,
          left: row.scrollLeft,
        };
        pause();
      },
      options,
    );
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse" || pointer?.id !== event.pointerId)
          return;
        if (row.scrollWidth <= row.clientWidth) return;
        const delta = event.clientX - pointer.x;
        if (!dragging && Math.abs(delta) < 5) return;
        dragging = true;
        suppressClick = true;
        row.setPointerCapture(event.pointerId);
        row.scrollLeft = pointer.left - delta;
      },
      options,
    );
    for (const eventName of ["pointerup", "pointercancel"] as const) {
      window.addEventListener(
        eventName,
        (event) => {
          if (pointer?.id !== event.pointerId) return;
          pointer = undefined;
          dragging = false;
          schedule();
        },
        options,
      );
    }
    row.addEventListener(
      "click",
      (event) => {
        if (!suppressClick || event.detail === 0) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { ...options, capture: true },
    );
    row.addEventListener(
      "dragstart",
      (event) => event.preventDefault(),
      options,
    );
    row.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType !== "mouse") return;
        mouseInside = true;
        pause();
      },
      options,
    );
    row.addEventListener(
      "pointerleave",
      (event) => {
        if (event.pointerType !== "mouse") return;
        mouseInside = false;
        schedule();
      },
      options,
    );
    row.addEventListener("focusin", pause, options);
    for (const eventName of [
      "wheel",
      "focusout",
      "keydown",
      "touchend",
      "touchcancel",
    ]) {
      row.addEventListener(eventName, schedule, { ...options, passive: true });
    }
    window.addEventListener(
      "blur",
      () => {
        pointer = undefined;
        mouseInside = false;
        dragging = false;
        schedule();
      },
      options,
    );
    motion.addEventListener(
      "change",
      () => {
        if (motion.matches)
          row.scrollTo({ left: row.scrollLeft, behavior: "instant" });
        schedule();
      },
      options,
    );
    document.addEventListener("visibilitychange", schedule, options);
    schedule();
    return () => {
      events.abort();
      window.clearTimeout(timer);
    };
  }, [enabled]);
  return ref;
}
