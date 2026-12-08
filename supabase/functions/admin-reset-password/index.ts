import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(payload: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method tidak diizinkan." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: "Konfigurasi server Supabase belum lengkap." }, 500);
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonResponse({ error: "Token otentikasi tidak ditemukan." }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 1. Verifikasi user pemanggil dari JWT
    const { data: callerData, error: callerErr } = await adminClient.auth.getUser(token);
    const caller = callerData?.user;
    if (callerErr || !caller || caller.is_anonymous || !caller.email) {
      return jsonResponse({ error: "Sesi tidak valid. Silakan login ulang sebagai Admin." }, 401);
    }

    // 2. Pastikan pemanggil terdaftar di public.admin_users
    const { data: adminRow, error: adminErr } = await adminClient
      .from("admin_users")
      .select("email")
      .eq("email", caller.email.toLowerCase())
      .maybeSingle();

    if (adminErr || !adminRow) {
      return jsonResponse({ error: "Akses ditolak: khusus Admin RumahKita." }, 403);
    }

    // 3. Validasi payload
    const body = await req.json().catch(() => ({}));
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!userId) {
      return jsonResponse({ error: "ID pengguna target wajib diisi." }, 400);
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return jsonResponse({ error: "Password baru harus 6 sampai 128 karakter." }, 400);
    }

    // 4. Pastikan target ada dan bukan akun anonim
    const { data: targetData, error: targetErr } = await adminClient.auth.admin.getUserById(userId);
    const targetUser = targetData?.user;
    if (targetErr || !targetUser) {
      return jsonResponse({ error: "Akun pengguna tidak ditemukan." }, 404);
    }
    if (targetUser.is_anonymous || !targetUser.email) {
      return jsonResponse(
        { error: "Perangkat undangan anonim tidak memakai password." },
        400
      );
    }

    // 5. Update password melalui Supabase Auth Admin API resmi
    const { data: updatedData, error: updateErr } = await adminClient.auth.admin.updateUserById(
      userId,
      {
        password: newPassword,
        email_confirm: true,
      }
    );

    if (updateErr) {
      return jsonResponse({ error: updateErr.message || "Gagal mereset password." }, 400);
    }

    return jsonResponse({
      ok: true,
      userId: updatedData.user.id,
      email: updatedData.user.email,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan pada server.";
    return jsonResponse({ error: message }, 500);
  }
});
