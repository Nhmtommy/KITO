import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser, getWorkspaceAccess, isManagerRole } from "@/lib/business";

const BUCKET = "business-logos";
const MAX_FILE_SIZE = 2 * 1024 * 1024;

const imageTypes = {
  "image/png": { extension: "png", matches: (bytes: Uint8Array) =>
    bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte) },
  "image/jpeg": { extension: "jpg", matches: (bytes: Uint8Array) =>
    bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/webp": { extension: "webp", matches: (bytes: Uint8Array) =>
    bytes.length >= 12 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP" },
} as const;

function getStoredLogoPath(url: string | null) {
  if (!url) return null;
  try {
    const pathname = new URL(url).pathname;
    const prefix = `/storage/v1/object/public/${BUCKET}/`;
    return pathname.startsWith(prefix) ? decodeURIComponent(pathname.slice(prefix.length)) : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Your sign-in session could not be verified. Refresh the page; sign in again if needed." }, { status: 401 });
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_SIZE + 64 * 1024) {
    return NextResponse.json({ error: "Choose an image smaller than 2 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Choose an image smaller than 2 MB." }, { status: 413 });
  }

  const imageType = imageTypes[file.type as keyof typeof imageTypes];
  if (!imageType) {
    return NextResponse.json({ error: "Use a PNG, JPG, or WebP image." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!imageType.matches(bytes)) {
    return NextResponse.json({ error: "The file contents do not match its image type." }, { status: 400 });
  }

  const access = await getWorkspaceAccess(supabase, user.id);
  if (!access) {
    return NextResponse.json({ error: "Save your business profile before uploading a logo." }, { status: 400 });
  }
  if (!isManagerRole(access.role)) return NextResponse.json({ error: "Only company owners and managers can change its logo." }, { status: 403 });
  const business = access.business;

  const oldLogoPathResult = await supabase
    .from("businesses")
    .select("logo_url")
    .eq("id", business.id)
    .maybeSingle();
  if (oldLogoPathResult.error) {
    return NextResponse.json({ error: "Could not load the current business logo." }, { status: 500 });
  }

  const path = `${business.id}/${randomUUID()}.${imageType.extension}`;
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) {
    return NextResponse.json({ error: `Logo upload failed: ${uploadError.message}` }, { status: 500 });
  }

  const { data: publicUrlData } = supabase.storage.from(BUCKET).getPublicUrl(path);
  const logoUrl = publicUrlData.publicUrl;
  const { error: updateError } = await supabase
    .from("businesses")
    .update({ logo_url: logoUrl })
    .eq("id", business.id);

  if (updateError) {
    await supabase.storage.from(BUCKET).remove([path]);
    return NextResponse.json({ error: "The logo uploaded, but the business profile could not be updated." }, { status: 500 });
  }

  const oldLogoPath = getStoredLogoPath(oldLogoPathResult.data?.logo_url ?? null);
  if (oldLogoPath?.startsWith(`${business.id}/`) && oldLogoPath !== path) {
    await supabase.storage.from(BUCKET).remove([oldLogoPath]);
  }

  revalidatePath("/documents/[id]", "page");
  revalidatePath("/settings");
  return NextResponse.json({ logo_url: logoUrl });
}

export async function DELETE() {
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) {
    return NextResponse.json({ error: "Your sign-in session could not be verified. Refresh the page; sign in again if needed." }, { status: 401 });
  }
  const access = await getWorkspaceAccess(supabase, user.id);
  if (!access) {
    return NextResponse.json({ error: "Set up your business profile before removing its logo." }, { status: 400 });
  }
  if (!isManagerRole(access.role)) return NextResponse.json({ error: "Only company owners and managers can change its logo." }, { status: 403 });
  const business = access.business;

  const { data: profile, error: readError } = await supabase
    .from("businesses")
    .select("logo_url")
    .eq("id", business.id)
    .maybeSingle();
  if (readError) {
    return NextResponse.json({ error: "Could not load the current business logo." }, { status: 500 });
  }

  const { error: updateError } = await supabase
    .from("businesses")
    .update({ logo_url: null })
    .eq("id", business.id);
  if (updateError) {
    return NextResponse.json({ error: "Could not remove the logo from the business profile." }, { status: 500 });
  }

  const oldLogoPath = getStoredLogoPath(profile?.logo_url ?? null);
  if (oldLogoPath?.startsWith(`${business.id}/`)) {
    const { error: removeError } = await supabase.storage.from(BUCKET).remove([oldLogoPath]);
    if (removeError) {
      return NextResponse.json({
        success: true,
        warning: "The logo was removed from the profile, but its stored file could not be deleted.",
      });
    }
  }

  revalidatePath("/documents/[id]", "page");
  revalidatePath("/settings");
  return NextResponse.json({ success: true });
}
