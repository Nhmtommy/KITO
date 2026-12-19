"use client";

import type { ProformaPdfData } from "@/lib/proforma-pdf";
import { prepareProformaPdf } from "./pdf-action";

async function previewLogo(): Promise<string | null> {
  const image = document.querySelector<HTMLImageElement>("[data-proforma-document] img");
  if (!image) return null;
  try {
    await Promise.race([image.decode(), new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("Logo timed out")), 5000))]);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 300;
    const scale = 300 / Math.max(image.naturalWidth, image.naturalHeight);
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
    canvas.getContext("2d")?.drawImage(image, (300 - width) / 2, (300 - height) / 2, width, height);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function proformaBlob(data: ProformaPdfData) {
  const logo = await previewLogo();
  const encoded = await prepareProformaPdf({ ...data, business: { ...data.business, logo } });
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  return new Blob([bytes], { type: "application/pdf" });
}
