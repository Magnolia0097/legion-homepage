import { jwtVerify, createRemoteJWKSet } from 'jose'

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

// 함수 안에서 만들면 요청마다 구글에서 공개키를 새로 받아 온다. 밖에 두면 10분 동안 다시 쓴다.
const JWKS = createRemoteJWKSet(new URL(FIREBASE_JWKS_URL))

export async function verifyFirebaseToken(
  token: string,
  projectId: string
): Promise<{ email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    })

    return { email: (payload['email'] as string) ?? '' }
  } catch {
    return null
  }
}
