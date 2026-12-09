"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;

export default function A4Preview({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setFitScale(Math.min(1, entry.contentRect.width / PAGE_WIDTH));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scale = zoomed ? 1 : fitScale;

  return (
    <div ref={viewport} className="min-w-0 overflow-x-auto print:overflow-visible">
      <div className="a4-preview-frame mx-auto print:!mx-0" style={{ height: PAGE_HEIGHT * scale, width: PAGE_WIDTH * scale }}>
        <div className="a4-preview-canvas" style={{ width: PAGE_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          {children}
        </div>
      </div>
      {fitScale < 1 && <button type="button" onClick={() => setZoomed((current) => !current)} className="button-secondary mx-auto mt-3 block print:hidden">
        {zoomed ? "Fit A4 page" : "Zoom to read"}
      </button>}
    </div>
  );
}
