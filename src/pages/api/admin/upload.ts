import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { requireAdmin } from '../../../lib/admin';
import { checkRateLimit, rateLimitResponse } from '../../../lib/rateLimit';
import { getAdminSupabase } from '../../../lib/supabase';

const MAX_MODEL_BYTES = 5 * 1024 * 1024; // 5 MB for .glb/.gltf
const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB raw input before WebP compression
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif']);
const MODEL_EXTS = new Set(['glb', 'gltf']);

export const POST: APIRoute = async ({ request, locals }) => {
  const rl = checkRateLimit(request, { keyPrefix: 'admin-upload', limit: 30, windowMs: 60_000 });
  if (!rl.ok) return rateLimitResponse(rl);

  const guard = await requireAdmin(locals.user);
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.error }), {
      status: guard.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const form = await request.formData();
    const file = form.get('file');
    const kind = String(form.get('kind') || 'image');

    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: 'No file provided.' }), { status: 400 });
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const isModel = kind === 'model';
    const allowed = isModel ? MODEL_EXTS : IMAGE_EXTS;

    if (!allowed.has(ext)) {
      return new Response(
        JSON.stringify({
          error: isModel
            ? '3D model must be .glb or .gltf'
            : 'Image must be .jpg, .jpeg, .png, .webp, or .avif',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const maxAllowed = isModel ? MAX_MODEL_BYTES : MAX_RAW_IMAGE_BYTES;
    if (file.size <= 0 || file.size > maxAllowed) {
      return new Response(
        JSON.stringify({
          error: `File size (${(file.size / 1024 / 1024).toFixed(2)} MB) must be under ${Math.round(maxAllowed / 1024 / 1024)} MB.`,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const bucket = isModel ? 'kix-models' : 'kix-images';
    const admin = getAdminSupabase();

    // Ensure public bucket exists
    const { data: bucketInfo } = await admin.storage.getBucket(bucket);
    if (!bucketInfo) {
      const { error: createErr } = await admin.storage.createBucket(bucket, {
        public: true,
        fileSizeLimit: MAX_MODEL_BYTES,
      });
      if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
        return new Response(JSON.stringify({ error: createErr.message }), { status: 500 });
      }
    }

    const safeBase = file.name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);

    const rawBuffer = new Uint8Array(await file.arrayBuffer());
    let uploadBuffer: Uint8Array = rawBuffer;
    let finalExt = ext;
    let contentType =
      ext === 'glb' ? 'model/gltf-binary' : 'model/gltf+json';

    if (!isModel) {
      uploadBuffer = new Uint8Array(await sharp(rawBuffer)
        .rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer());
      finalExt = 'webp';
      contentType = 'image/webp';
    }

    const objectPath = `${Date.now()}-${safeBase || 'asset'}.${finalExt}`;

    const { error: uploadErr } = await admin.storage.from(bucket).upload(objectPath, uploadBuffer, {
      contentType,
      upsert: false,
    });

    if (uploadErr) {
      return new Response(JSON.stringify({ error: uploadErr.message }), { status: 500 });
    }

    const { data: pub } = admin.storage.from(bucket).getPublicUrl(objectPath);

    return new Response(
      JSON.stringify({
        url: pub.publicUrl,
        bucket,
        path: objectPath,
        format: finalExt,
        sizeBytes: uploadBuffer.byteLength,
        originalSizeBytes: file.size,
      }),
      { status: 201, headers: { 'Content-Type': 'application/json', ...rl.headers } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Upload failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
