"use server";

import { createProformaPdf, type ProformaPdfData } from "@/lib/proforma-pdf";

export async function prepareProformaPdf(data: ProformaPdfData) {
  const pdf = await createProformaPdf(data);
  return Buffer.from(pdf.output("arraybuffer")).toString("base64");
}
