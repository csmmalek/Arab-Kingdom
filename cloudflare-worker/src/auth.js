import { createRemoteJWKSet, jwtVerify } from 'jose';

// تكييف لفكرة تحقق Firebase JWT في Relics، دون حساب خدمة أو صلاحياته.
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'), { timeoutDuration: 5000 });
export async function verifyFirebaseToken(token, projectId, keys = googleKeys) {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ['RS256'], audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`, requiredClaims: ['sub', 'iat', 'exp', 'auth_time'],
    clockTolerance: 5,
  });
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128 ||
      !Number.isFinite(payload.iat) || payload.iat > now + 5 ||
      !Number.isFinite(payload.auth_time) || payload.auth_time > now + 5 || payload.auth_time < 0 ||
      payload.email_verified !== true) throw new Error('UNAUTHENTICATED');
  return payload;
}
