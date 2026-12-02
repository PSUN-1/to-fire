import { NextResponse } from 'next/server';

// ==========================================
// [캐싱 변수] 서버 메모리에 토큰을 임시 저장합니다.
// ==========================================
let cachedToken = null;
let tokenExpiration = null;

export async function POST(request) {
  const NH_APP_KEY = process.env.NEXT_PUBLIC_NH_APP_KEY;
  const NH_APP_SECRET = process.env.NEXT_PUBLIC_NH_APP_SECRET;

  if (!NH_APP_KEY || !NH_APP_SECRET) {
    return NextResponse.json({ error: "환경변수(API 키)가 없습니다." }, { status: 400 });
  }

  try {
    const { ticker } = await request.json(); 
    if (!ticker) throw new Error("종목코드가 필요합니다.");

    let accessToken = cachedToken;
    const now = Date.now();

    // ==========================================
    // 1. 토큰 발급 로직 (만료 여부 검사 포함)
    // ==========================================
    // 토큰이 아예 없거나, 만료시간이 지났거나, 만료 5분 전이라면 새로 발급받습니다.
    if (!accessToken || !tokenExpiration || now > tokenExpiration - (5 * 60 * 1000)) {
      console.log(`[FIRE GATE] 나무증권 토큰 새로 발급 중... (기존 만료 또는 최초 실행)`);
      
      const bodyString = `appkey=${NH_APP_KEY}&appsecretkey=${NH_APP_SECRET}&grant_type=client_credentials&scope=oob`;

      const tokenRes = await fetch('https://api.nhplug.com:8443/oauth2/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: bodyString
      });

      if (!tokenRes.ok) throw new Error("나무증권 토큰 발급 실패");
      
      const tokenData = await tokenRes.json();
      accessToken = tokenData.access_token;
      
      // 응답에 만료시간(expires_in)이 있다면 적용, 없다면 기본 24시간 적용
      const expiresInMs = tokenData.expires_in ? Number(tokenData.expires_in) * 1000 : 24 * 60 * 60 * 1000;
      
      // 전역 변수에 갱신된 토큰과 다음 만료시간 저장
      cachedToken = accessToken;
      tokenExpiration = now + expiresInMs;
    } else {
      console.log(`[FIRE GATE] 캐싱된 기존 토큰을 재사용합니다. (API 호출 절약)`);
    }

    // ==========================================
    // 2. 해당 종목 현재가 조회
    // ==========================================
    const priceRes = await fetch('https://api.nhplug.com:8443/gbstock/quote/v1/current', {
      method: 'POST',
      headers: {
        'content-type': 'application/json;charset=utf-8',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ Input_0: { iem_cd: ticker } })
    });

    if (!priceRes.ok) throw new Error("나무증권 현재가 조회 실패");

    const priceData = await priceRes.json();
    const currentPrice = Number(priceData.Output_0.trdprc);

    // 3. 현재가 전달
    return NextResponse.json({ price: currentPrice });

  } catch (error) {
    console.error("실전 백엔드 에러:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}