import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // CNN Business가 차트를 그릴 때 사용하는 실제 내부 API 주소
    const cnnApiUrl = 'https://production.dataviz.cnn.io/index/fearandgreed/graphdata';

    // 봇(Bot) 차단을 피하기 위해 실제 크롬 브라우저인 것처럼 위장(User-Agent)합니다.
    const response = await fetch(cnnApiUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
      // CNN 서버 부담을 줄이기 위해 Next.js 자체 캐싱 적용 (1시간마다 갱신)
      next: { revalidate: 3600 } 
    });

    if (!response.ok) throw new Error('CNN 서버 통신 실패');

    const rawData = await response.json();

    // 1. 현재 공포탐욕지수 점수 추출
    const currentScore = Math.round(rawData.fear_and_greed.score);
    const currentRating = rawData.fear_and_greed.rating; // 'fear', 'greed', 'extreme greed' 등

    // 2. 1년 치 과거 차트 데이터 가공 (Recharts가 읽기 좋은 형태로 변환)
    const historicalData = rawData.fear_and_greed_historical.data.map(item => {
      // item.x 는 timestamp(밀리초), item.y 는 지수 점수입니다.
      const date = new Date(item.x);
      const dateStr = `${date.getMonth() + 1}/${date.getDate()}`; // '11/15' 형식
      
      return {
        date: dateStr,
        index: Math.round(item.y)
      };
    });

    return NextResponse.json({
      success: true,
      current: {
        score: currentScore,
        rating: currentRating,
      },
      history: historicalData
    });

  } catch (error) {
    console.error("FGI API 에러:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}