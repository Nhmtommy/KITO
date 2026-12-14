"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;

export default function A4Preview({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);
  const [contentHeight, setContentHeight] = useState(PAGE_HEIGHT);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const viewportElement = viewport.current;
    const canvasElement = canvas.current;
    if (!viewportElement || !canvasElement) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.target === viewportElement) setFitScale(Math.min(1, entry.contentRect.width / PAGE_WIDTH));
      setContentHeight(Math.max(PAGE_HEIGHT, canvasElement.scrollHeight));
    });
    observer.observe(viewportElement);
    observer.observe(canvasElement);
    setContentHeight(Math.max(PAGE_HEIGHT, canvasElement.scrollHeight));
    return () => observer.disconnect();
  }, []);

  const scale = zoomed ? 1 : fitScale;
  const previewHeight = Math.ceil(contentHeight / PAGE_HEIGHT) * PAGE_HEIGHT;

  return (
    <div ref={viewport} className="min-w-0 overflow-x-auto print:overflow-visible">
      <div className="a4-preview-frame mx-auto print:!mx-0" style={{ height: previewHeight * scale, width: PAGE_WIDTH * scale }}>
        <div ref={canvas} className="a4-preview-canvas" style={{ width: PAGE_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          {children}
        </div>
      </div>
      {fitScale < 1 && <button type="button" onClick={() => setZoomed((current) => !current)} className="button-secondary mx-auto mt-3 block print:hidden">
        {zoomed ? "Fit A4 page" : "Zoom to read"}
      </button>}
    </div>
  );
}
