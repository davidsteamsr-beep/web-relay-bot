import { useEffect } from "react";

// Signed distance to a rounded rectangle. Only the outer bevel samples
// displaced pixels. Neutral RG throughout the interior keeps type sharp.
function displacement(w: number, h: number, radius: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const map = ctx.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  const bevel = Math.min(24, h * .33, w * .33);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x > r + bevel && x < w - r - bevel && y > bevel && y < h - bevel) {
        const i = (y*w+x)*4;
        map.data[i] = map.data[i+1] = 128;
        map.data[i+3] = 255;
        continue;
      }
      const dx = x + .5 - w / 2;
      const dy = y + .5 - h / 2;
      const a = Math.abs(dx) - w / 2 + r;
      const b = Math.abs(dy) - h / 2 + r;
      const len = Math.hypot(Math.max(a, 0), Math.max(b, 0));
      const d = r - len - Math.min(Math.max(a, b), 0);
      const t = Math.max(0, Math.min(1, d / bevel));
      const bend = 124 * (1 - t) ** 2 * (1 + t * 1.7);
      const nx = len ? Math.max(a, 0) / len : Number(a > b);
      const ny = len ? Math.max(b, 0) / len : Number(b >= a);
      const i = (y * w + x) * 4;
      map.data[i] = 128 - Math.sign(dx) * nx * bend;
      map.data[i+1] = 128 - Math.sign(dy) * ny * bend;
      map.data[i+3] = 255;
    }
  }
  ctx.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

export function Lenses() {
  useEffect(() => {
    if (!window.IntersectionObserver || !window.ResizeObserver ||
        !CSS.supports("backdrop-filter", "url(#lens)") ||
        navigator.hardwareConcurrency <= 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const defs = document.getElementById("relay-lenses")!;
    const seen = new Set<HTMLElement>();
    const selector = [".tabbar", ".studio-pill", ".btn-metal", ".btn-ghost", ".studio-hero",
      ".liquid-card", ".studio-icon", ".studio-segment", ".input-dark", ".optic"].join(",");
    function evict() {
      const active = new Set(Array.from(seen, el => el.style.getPropertyValue("--lens")));
      for (const filter of defs.children) {
        if (!active.has("url(#" + filter.id + ")")) {
          filter.remove();
          return;
        }
      }
    }
    const resize = new ResizeObserver(entries => {
      for (const { target } of entries) {
        const el = target as HTMLElement;
        const w = el.offsetWidth, h = el.offsetHeight;
        el.style.removeProperty("--lens");
        if (!w || !h || w*h > 190000) continue;
        const r = Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
        const id = ["lens", w, h, r].join("-");
        if (!document.getElementById(id)) {
          if (defs.childElementCount >= 24) evict();
          if (defs.childElementCount >= 24) continue;
          const url = displacement(w, h, r);
          if (!url) continue;
          const filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
          filter.id = id;
          filter.setAttribute("color-interpolation-filters", "sRGB");
          filter.innerHTML = '<feImage x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" href="' + url + '" result="map"/>' +
            '<feDisplacementMap in="SourceGraphic" in2="map" scale="42" xChannelSelector="R" yChannelSelector="G"/>';
          filter.setAttribute("x","0%");
          filter.setAttribute("y","0%");
          filter.setAttribute("width","100%");
          filter.setAttribute("height","100%");
          defs.appendChild(filter);
        }
        el.style.setProperty("--lens", "url(#" + id + ")");
      }
    });
    const viewport = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) resize.observe(target);
        else {
          resize.unobserve(target);
          (target as HTMLElement).style.removeProperty("--lens");
        }
      }
    });
    const scan = () => {
      for (const el of seen) {
        if (el.isConnected) continue;
        seen.delete(el);
        viewport.unobserve(el);
        resize.unobserve(el);
      }
      document.querySelectorAll<HTMLElement>(selector).forEach(el => {
        if (seen.has(el)) return;
        seen.add(el);
        viewport.observe(el);
      });
    };
    let touched: HTMLElement | null = null;
    const release = () => {
      touched?.removeAttribute("data-touch");
      touched = null;
    };
    const press = (event: PointerEvent) => {
      release();
      if (!(event.target instanceof Element)) return;
      touched = event.target.closest<HTMLElement>(selector);
      if (!touched) return;
      const rect = touched.getBoundingClientRect();
      touched.style.setProperty("--hx", (event.clientX - rect.left) + "px");
      touched.style.setProperty("--hy", (event.clientY - rect.top) + "px");
      touched.dataset.touch = "true";
    };
    document.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    scan();
    // Ignore text changes, chart frames and SVG additions.
    const changes = new MutationObserver(records => {
      if (records.some(record => [...record.addedNodes, ...record.removedNodes]
        .some(node => node instanceof HTMLElement))) scan();
    });
    changes.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
      changes.disconnect();
      viewport.disconnect();
      resize.disconnect();
      seen.forEach(el => el.style.removeProperty("--lens"));
    };
  }, []);
  return <svg width="0" height="0" aria-hidden className="absolute"><defs id="relay-lenses" /></svg>;
}
