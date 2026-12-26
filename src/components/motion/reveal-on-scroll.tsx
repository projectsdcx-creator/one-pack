"use client";

import { useEffect } from "react";

/**
 * Fade-in on scroll for the shop. Marks [data-reveal] blocks with data-visible as they enter the
 * screen (once). Blocks already on screen are marked before the effect switches on, so nothing
 * above the fold ever disappears; content streamed in or added by client navigation is picked up
 * too. With reduced motion (or without JavaScript) everything simply shows. CSS: globals.css.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const show = (el: Element) => el.setAttribute("data-visible", "");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12 },
    );
    const inView = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.top < window.innerHeight && r.bottom > 0;
    };
    const watch = (root: ParentNode) => {
      for (const el of root.querySelectorAll("[data-reveal]:not([data-visible])")) {
        if (inView(el)) show(el);
        else io.observe(el);
      }
    };

    watch(document);
    document.documentElement.classList.add("js-motion");
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        for (const node of r.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches("[data-reveal]:not([data-visible])")) {
            if (inView(node)) show(node);
            else io.observe(node);
          }
          watch(node);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
      document.documentElement.classList.remove("js-motion");
    };
  }, []);
  return null;
}
