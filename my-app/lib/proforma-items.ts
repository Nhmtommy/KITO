import type { SupabaseClient } from "@supabase/supabase-js";
import { itemCatalog } from "@/app/documents/new/item-catalog";

export type ProformaItemLine = {
  item_id: string | null;
  description: string;
  hs_code: string;
  quantity: number;
  unit_price: number;
  line_order: number;
};

export async function saveNewItemsForProforma(
  supabase: SupabaseClient,
  businessId: string,
  lines: ProformaItemLine[],
) {
  const catalogUnits = new Map(itemCatalog.map((entry) => [entry.name.trim().toLocaleLowerCase(), entry.unit]));
  const { data: savedItems, error: loadError } = await supabase
    .from("items")
    .select("id, description")
    .eq("business_id", businessId);
  if (loadError) throw loadError;

  const itemIdsByName = new Map<string, string>();
  for (const item of savedItems ?? []) {
    const key = item.description.trim().toLocaleLowerCase();
    if (key && !itemIdsByName.has(key)) itemIdsByName.set(key, item.id);
  }

  const newItemsByName = new Map<string, Omit<ProformaItemLine, "item_id" | "quantity" | "line_order">>();
  for (const line of lines) {
    const key = line.description.trim().toLocaleLowerCase();
    if (!line.item_id && key && !itemIdsByName.has(key) && !newItemsByName.has(key)) {
      newItemsByName.set(key, { description: line.description.trim(), hs_code: line.hs_code.trim(), unit_price: line.unit_price });
    }
  }

  const createdItemIds: string[] = [];
  if (newItemsByName.size) {
    const { data: insertedItems, error: insertError } = await supabase
      .from("items")
      .insert([...newItemsByName.values()].map((item) => ({
        business_id: businessId,
        description: item.description,
        unit_price: item.unit_price,
        hs_code: item.hs_code || null,
        unit: catalogUnits.get(item.description.trim().toLocaleLowerCase()) || null,
      })))
      .select("id, description");
    if (insertError) throw insertError;
    for (const item of insertedItems ?? []) {
      const key = item.description.trim().toLocaleLowerCase();
      itemIdsByName.set(key, item.id);
      createdItemIds.push(item.id);
    }
  }

  return {
    lines: lines.map((line) => ({
      ...line,
      item_id: line.item_id ?? itemIdsByName.get(line.description.trim().toLocaleLowerCase()) ?? null,
    })),
    createdItemIds,
  };
}

export async function removeNewItemsAfterFailure(supabase: SupabaseClient, businessId: string, itemIds: string[]) {
  if (!itemIds.length) return;
  await supabase.from("items").delete().eq("business_id", businessId).in("id", itemIds);
}
