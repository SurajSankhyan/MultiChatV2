import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { create, verify, getNumericDate } from "https://deno.land/x/djwt@v2.8/mod.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, DELETE',
}

// Helper to resolve and import cryptographic keys supporting symmetric (HS256) and asymmetric (ES256/RS256 JWKS) keys
async function importJwtKey(rawKey: string, usages: KeyUsage[]): Promise<CryptoKey> {
  const cleanKey = rawKey.trim()

  if (cleanKey.startsWith('{')) {
    try {
      const jwks = JSON.parse(cleanKey)
      const keys = jwks.keys || [jwks]
      const jwk = keys[0]

      if (jwk.kty === 'EC') {
        return await crypto.subtle.importKey(
          "jwk",
          jwk,
          { name: "ECDSA", namedCurve: jwk.crv || "P-256" },
          false,
          usages
        )
      }

      if (jwk.kty === 'RSA') {
        return await crypto.subtle.importKey(
          "jwk",
          jwk,
          { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
          false,
          usages
        )
      }

      if (jwk.kty === 'oct') {
        return await crypto.subtle.importKey(
          "jwk",
          jwk,
          { name: "HMAC", hash: "SHA-256" },
          false,
          usages
        )
      }
    } catch (err) {
      console.error('Failed to parse JWKS JSON:', err.message)
    }
  }

  const encoder = new TextEncoder()
  return await crypto.subtle.importKey(
    "raw",
    encoder.encode(cleanKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usages
  )
}

let cachedP1Key: CryptoKey | null = null;

async function getP1VerifyKey(rawKey?: string): Promise<CryptoKey> {
  if (cachedP1Key) return cachedP1Key;

  if (rawKey && rawKey.trim()) {
    try {
      return await importJwtKey(rawKey, ["verify"]);
    } catch (err: any) {
      console.warn('Static secret verification key import warning:', err.message);
    }
  }

  const jwksRes = await fetch('https://bwwdzkhtnaepamsfivds.supabase.co/auth/v1/.well-known/jwks.json');
  if (!jwksRes.ok) {
    throw new Error(`Failed to fetch Central Auth JWKS: ${jwksRes.statusText}`);
  }
  const jwksText = await jwksRes.text();
  const key = await importJwtKey(jwksText, ["verify"]);
  cachedP1Key = key;
  return key;
}

function upgradeGoogleAvatar(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  return rawUrl.includes('googleusercontent.com')
    ? rawUrl.replace(/=s\d+(-c)?$/, '=s800-c')
    : rawUrl;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const url = new URL(req.url)

  try {
    const PROJECT_1_JWT_SECRET = Deno.env.get('PROJECT_1_JWT_SECRET') || Deno.env.get('Central Auth Project JWT')
    const PROJECT_2_JWT_SECRET = Deno.env.get('PROJECT_2_JWT_SECRET') || Deno.env.get('Multichat JWT') || Deno.env.get('YT Timestamp JWT')
    const WEBHOOK_SECRET = Deno.env.get('WEBHOOK_SECRET')

    if (!PROJECT_2_JWT_SECRET) {
      return new Response(
        JSON.stringify({ error: 'Server misconfiguration: Multichat JWT secret is missing' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const getP2ServiceToken = async () => {
      return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    }

    // -------------------------------------------------------------
    // PATH 1: USER DELETION WEBHOOK HANDLER
    // -------------------------------------------------------------
    if (url.pathname.endsWith('/delete-user')) {
      const webhookSecret = req.headers.get('x-webhook-secret')
      if (WEBHOOK_SECRET && webhookSecret !== WEBHOOK_SECRET) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized webhook request' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const body = await req.json()
      const deletedUser = body.old_record || body.record
      if (!deletedUser || !deletedUser.id) {
        return new Response(
          JSON.stringify({ error: 'Missing user ID in webhook payload' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const userUuid = deletedUser.id
      const serviceToken = await getP2ServiceToken()
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!
      const p2Url = `${supabaseUrl}/rest/v1/users_data?id=eq.${userUuid}`

      const syncRes = await fetch(p2Url, {
        method: 'DELETE',
        headers: {
          'apikey': serviceToken,
          'Authorization': `Bearer ${serviceToken}`
        }
      })

      if (!syncRes.ok) {
        console.error(`Failed to delete user ${userUuid}:`, syncRes.status, await syncRes.text())
        return new Response(
          JSON.stringify({ error: 'Failed to delete user from local database' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      return new Response(
        JSON.stringify({ message: 'User successfully deleted' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // -------------------------------------------------------------
    // PATH 3: USER UPDATE WEBHOOK HANDLER (users_data only)
    // -------------------------------------------------------------
    if (url.pathname.endsWith('/update-user')) {
      const webhookSecret = req.headers.get('x-webhook-secret')
      if (WEBHOOK_SECRET && webhookSecret !== WEBHOOK_SECRET) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized webhook request' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const body = await req.json()
      const updatedUser = body.record
      if (!updatedUser || !updatedUser.id) {
        return new Response(
          JSON.stringify({ error: 'Missing user ID in webhook payload' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const userUuid = updatedUser.id
      const newUsername = updatedUser.username || ''
      const newCountry = updatedUser.country || ''
      const email = updatedUser.email || ''
      const isBanned = updatedUser.is_banned === true
      const newAvatarUrl = upgradeGoogleAvatar(updatedUser.avatar_url)

      const serviceToken = await getP2ServiceToken()
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!

      const userDataBody: Record<string, any> = {
        id: userUuid,
        email: email,
        name: newUsername,
        country: newCountry,
        is_banned: isBanned
      }
      if (newAvatarUrl) userDataBody.avatar_url = newAvatarUrl

      const syncRes1 = await fetch(`${supabaseUrl}/rest/v1/users_data?on_conflict=id`, {
        method: 'POST',
        headers: {
          'apikey': serviceToken,
          'Authorization': `Bearer ${serviceToken}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify(userDataBody)
      })

      if (!syncRes1.ok) {
        console.error(`Failed to update users_data for ${userUuid}:`, syncRes1.status, await syncRes1.text())
        return new Response(
          JSON.stringify({ error: 'Failed to update users_data in local database' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      return new Response(
        JSON.stringify({ message: 'User successfully updated/inserted' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // -------------------------------------------------------------
    // PATH 2: TOKEN SWAP HANDLER
    // -------------------------------------------------------------
    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Missing or malformed Authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    const token1 = authHeader.split(' ')[1]

    // 1. Verify Central Auth JWT (supports static secret + live JWKS fallback)
    let decoded: Record<string, any>;
    try {
      const key1 = await getP1VerifyKey(PROJECT_1_JWT_SECRET);
      decoded = await verify(token1, key1);
    } catch (_tokenErr: any) {
      cachedP1Key = null;
      try {
        const key1 = await getP1VerifyKey();
        decoded = await verify(token1, key1);
      } catch (retryErr: any) {
        console.error('Project 1 Token verification failed:', retryErr.message)
        return new Response(
          JSON.stringify({ error: `Invalid or expired Project 1 token: ${retryErr.message}` }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    }

    const userUuid = decoded.sub
    if (!userUuid) {
      return new Response(
        JSON.stringify({ error: 'User UUID not found in token claims' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // 2. CHECK BAN STATUS BEFORE ALLOWING TOKEN SWAP
    const serviceToken = await getP2ServiceToken()
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!

    try {
      const checkBanRes = await fetch(`${supabaseUrl}/rest/v1/users_data?id=eq.${userUuid}&select=is_banned`, {
        method: 'GET',
        headers: {
          'apikey': serviceToken,
          'Authorization': `Bearer ${serviceToken}`
        }
      })
      if (checkBanRes.ok) {
        const checkBanData = await checkBanRes.json()
        if (checkBanData && checkBanData.length > 0 && checkBanData[0].is_banned === true) {
          return new Response(
            JSON.stringify({ error: 'This user account has been banned from the system.' }),
            { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }
      }
    } catch (banCheckErr) {
      console.error('Failed to verify user ban status:', banCheckErr.message)
    }

    // 3. Re-sign token for Multi Chat using Project 2's secret (HS256)
    const key2 = await importJwtKey(PROJECT_2_JWT_SECRET, ["sign"])
    const payload = {
      ...decoded,
      iss: `${supabaseUrl}/auth/v1`,
      iat: getNumericDate(0),
      exp: getNumericDate(3600)
    }
    const token2 = await create({ alg: "HS256", typ: "JWT" }, payload, key2)

    // 4. Insert fallback users_data row ONLY if missing (never overwrite webhook-synced creator data or write back to Central Auth)
    const username = decoded.user_metadata?.username || decoded.user_metadata?.full_name || decoded.user_metadata?.name || decoded.email?.split('@')[0] || 'user'
    const oauthAvatar = upgradeGoogleAvatar(decoded.user_metadata?.avatar_url || decoded.user_metadata?.picture || null)
    const country = decoded.user_metadata?.country || ''

    const localBody: Record<string, any> = {
      id: userUuid,
      email: decoded.email || '',
      name: username,
      country: country
    }
    if (oauthAvatar) localBody.avatar_url = oauthAvatar

    await fetch(`${supabaseUrl}/rest/v1/users_data?on_conflict=id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': serviceToken,
        'Authorization': `Bearer ${serviceToken}`,
        'Prefer': 'resolution=ignore-duplicates'
      },
      body: JSON.stringify(localBody)
    }).then(async (res) => {
      if (!res.ok) console.error('Local users_data fallback insert failed:', res.status, await res.text());
    }).catch(err => console.error('Local users_data fallback exception:', err.message))

    return new Response(
      JSON.stringify({
        access_token: token2,
        token_type: 'bearer',
        expires_in: 3600,
        user: {
          id: userUuid,
          email: decoded.email || '',
          user_metadata: decoded.user_metadata || {}
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err) {
    console.error('Request handler execution failed:', err.message)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
