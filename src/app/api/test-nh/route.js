import { NextResponse } from 'next/server';

export async function GET() {
  const NH_APP_KEY = process.env.NEXT_PUBLIC_NH_APP_KEY;
  const NH_APP_SECRET = process.env.NEXT_PUBLIC_NH_APP_SECRET;

  if (!NH_APP_KEY || !NH_APP_SECRET) {
    return NextResponse.json({ error: "환경변수(API 키)가 비어있습니다." }, { status: 400 });
  }

  try {
    // 1. 토큰 발급 요청 (서버가 원하는 가장 원초적인 x-www-form-urlencoded 텍스트 조합 방식)
    const bodyString = `appkey=${NH_APP_KEY}&appsecretkey=${NH_APP_SECRET}&grant_type=client_credentials&scope=oob`;

    const tokenRes = await fetch('https://api.nhplug.com:8443/oauth2/token', {
      method: 'POST',
      headers: { 
        'content-type': 'application/x-www-form-urlencoded' 
      },
      body: bodyString
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      return NextResponse.json({ 
        step: "1. 토큰 발급 실패", 
        status: tokenRes.status, 
        rawError: errText,
        hint: "통신 규격은 정상입니다. NH Plug 홈페이지에서 해당 AppKey가 API 구독 신청이 되어있는지, 키 값이 정확한지 확인하세요."
      }, { status: 500 });
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;

    // 2. SOXL 현재가 조회 요청
    const priceRes = await fetch('https://api.nhplug.com:8443/gbstock/quote/v1/current', {
      method: 'POST',
      headers: {
        'content-type': 'application/json;charset=utf-8',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ Input_0: { iem_cd: "SOXL" } })
    });

    if (!priceRes.ok) {
      const errText = await priceRes.text();
      return NextResponse.json({ step: "2. 현재가 조회 실패", status: priceRes.status, rawError: errText }, { status: 500 });
    }

    const priceData = await priceRes.json();

    return NextResponse.json({
      success: true,
      token: accessToken.substring(0, 15) + "...(보안상 생략)", 
      priceData: priceData
    });

  } catch (error) {
    return NextResponse.json({ step: "서버 내부 코드 에러", error: error.message }, { status: 500 });
  }
}