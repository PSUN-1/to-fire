import YahooFinance from 'yahoo-finance2';
import { NextResponse } from 'next/server';

const yahooFinance = new YahooFinance();

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || '1년';
  const ticker = searchParams.get('ticker') || 'TQQQ'; // 요청받은 종목코드(TQQQ or SOXL)

  const end = new Date();
  const start = new Date();
  let interval = '1d'; 

  if (period.includes('달')) {
    const months = parseInt(period.replace('달', ''));
    start.setMonth(start.getMonth() - months);
  } else if (period.includes('년')) {
    const years = parseInt(period.replace('년', ''));
    start.setFullYear(start.getFullYear() - years);
    
    if (years >= 5) interval = '1mo';
    else if (years >= 2) interval = '1wk';
  }

  try {
    const results = await yahooFinance.historical(ticker, {
      period1: start,
      period2: end,
      interval: interval
    });

    const data = results.map(item => {
      const dateStr = item.date.toLocaleDateString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit' });
      return {
        date: dateStr,
        price: Number(item.close.toFixed(2)) 
      };
    });

    return NextResponse.json({ data });
  } catch (error) {
    console.error("야후 파이낸스 에러:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}