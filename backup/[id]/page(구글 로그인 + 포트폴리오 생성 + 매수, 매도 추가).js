'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation'; // useParams 추가

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function PortfolioDetail() {
  const router = useRouter();
  const params = useParams(); // URL 파라미터를 가장 안전하게 가져오는 방법
  const portfolioId = params?.id;
  
  const [portfolio, setPortfolio] = useState(null);
  const [errorMsg, setErrorMsg] = useState(''); // 에러 메시지 띄우기용 상태
  
  // 거래 입력 폼 상태 관리
  const [tradeType, setTradeType] = useState('BUY_FULL');
  const [tradePrice, setTradePrice] = useState('');
  const [tradeQty, setTradeQty] = useState('');

  const fetchDetail = async () => {
    if (!portfolioId) return; // ID가 없으면 중단

    const { data, error } = await supabase
      .from('portfolios')
      .select('*')
      .eq('id', portfolioId)
      .single();
      
    if (error) {
      console.error("데이터 불러오기 에러:", error);
      setErrorMsg(error.message); // 화면에 에러를 띄움
    } else {
      setPortfolio(data);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [portfolioId]);

  // ==========================================
  // [예외 처리] 에러가 발생한 경우 보여줄 화면
  // ==========================================
  if (errorMsg) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-xl shadow-md border max-w-md w-full">
          <p className="text-red-600 font-extrabold text-lg mb-2">데이터를 불러오지 못했습니다 🚨</p>
          <p className="text-gray-600 text-sm mb-6 break-words bg-gray-100 p-3 rounded">{errorMsg}</p>
          <button onClick={() => router.push('/')} className="px-4 py-2 w-full bg-black text-white font-bold rounded-lg hover:bg-gray-800 transition">
            대시보드로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // [예외 처리] 데이터를 가져오는 중인 화면
  // ==========================================
  if (!portfolio) {
    return <div className="min-h-screen flex items-center justify-center font-bold text-gray-500">데이터를 분석 중입니다...</div>;
  }

  // ==========================================
  // [1] 무한매수법 V4.0 핵심 수식 계산 로직
  // ==========================================
  const t = Number(portfolio.current_t);
  const d = Number(portfolio.division_count);
  const remainSeed = Number(portfolio.total_seed) - Number(portfolio.used_seed);
  const avgPrice = Number(portfolio.avg_price);
  const totalQty = Number(portfolio.total_quantity);
  const isTQQQ = portfolio.ticker === 'TQQQ';
  const is20Div = d === 20;

  const alpha = isTQQQ ? 15 : 20;
  const beta = isTQQQ ? (is20Div ? 1.5 : 0.75) : (is20Div ? 2 : 1);
  const starPercent = alpha - (beta * t);
  const starPrice = avgPrice * (1 + (starPercent / 100));

  const dailyAmount = d - t > 0 ? remainSeed / (d - t) : 0;
  const isFirstHalf = t < (d / 2);
  const isZeroT = t === 0;

  const sellTargetPrice = isTQQQ ? avgPrice * 1.15 : avgPrice * 1.20;

  // ==========================================
  // [2] 거래 기록 및 T값 동적 갱신 로직
  // ==========================================
  const handleTradeSubmit = async (e) => {
    e.preventDefault();
    if (!tradePrice || !tradeQty) return alert('체결 단가와 수량을 입력해주세요.');

    const price = Number(tradePrice);
    const qty = Number(tradeQty);
    let newT = t;
    let newUsedSeed = Number(portfolio.used_seed);
    let newAvgPrice = avgPrice;
    let newTotalQty = totalQty;

    if (tradeType === 'BUY_FULL') {
      newT = t + 1;
      newUsedSeed += (price * qty);
      newAvgPrice = totalQty + qty > 0 ? ((avgPrice * totalQty) + (price * qty)) / (totalQty + qty) : price;
      newTotalQty += qty;
    } else if (tradeType === 'BUY_HALF') {
      newT = t + 0.5;
      newUsedSeed += (price * qty);
      newAvgPrice = totalQty + qty > 0 ? ((avgPrice * totalQty) + (price * qty)) / (totalQty + qty) : price;
      newTotalQty += qty;
    } else if (tradeType === 'SELL_QUARTER') {
      newT = t * 0.75;
      newTotalQty -= qty;
    }

    const { error: updateError } = await supabase
      .from('portfolios')
      .update({
        current_t: newT,
        used_seed: newUsedSeed,
        avg_price: newAvgPrice,
        total_quantity: newTotalQty
      })
      .eq('id', portfolio.id);

    if (!updateError) {
      await supabase.from('trade_logs').insert([{
        portfolio_id: portfolio.id,
        trade_date: new Date().toISOString().split('T')[0],
        trade_type: tradeType,
        price: price,
        quantity: qty,
        t_change: newT - t
      }]);
      alert('거래가 기록되고 T값이 갱신되었습니다!');
      setTradePrice('');
      setTradeQty('');
      fetchDetail(); 
    } else {
      alert('업데이트 오류: ' + updateError.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-12">
      <div className="max-w-4xl mx-auto mb-6">
        <button onClick={() => router.push('/')} className="mb-4 px-4 py-2 bg-white border rounded-lg text-sm font-bold shadow-sm hover:bg-gray-100">
          ← 대시보드로 돌아가기
        </button>
      </div>

      <div className="max-w-4xl mx-auto bg-white p-8 rounded-xl shadow-sm border mb-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-3 py-1 bg-blue-600 text-white text-sm font-bold rounded-lg">{portfolio.ticker} (V4.0)</span>
              <h1 className="text-2xl font-extrabold">{portfolio.name}</h1>
            </div>
            <p className="text-gray-500 font-semibold">총 설정 시드: ${Number(portfolio.total_seed).toLocaleString()} | {portfolio.division_count}분할</p>
          </div>
          <div className="text-right bg-blue-50 px-4 py-2 rounded-lg border border-blue-100">
            <p className="text-sm font-bold text-blue-800">현재 상태</p>
            <p className="font-extrabold text-lg text-blue-600">
              {isZeroT ? "최초 진입 대기" : (isFirstHalf ? "전반전 진행 중" : "후반전 진입")}
            </p>
          </div>
        </div>
        
        {/* 요약 카드 */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="p-4 bg-gray-50 border rounded-xl text-center">
            <p className="text-xs text-gray-500 font-bold mb-1">현재 진행 회차 (T)</p>
            <p className="text-2xl font-extrabold text-blue-600">{t.toFixed(2)}</p>
          </div>
          <div className="p-4 bg-gray-50 border rounded-xl text-center">
            <p className="text-xs text-gray-500 font-bold mb-1">Star 값 (%)</p>
            <p className="text-2xl font-extrabold text-purple-600">{isZeroT ? "-" : `${starPercent.toFixed(2)}%`}</p>
          </div>
          <div className="p-4 bg-gray-50 border rounded-xl text-center">
            <p className="text-xs text-gray-500 font-bold mb-1">현재 평단가</p>
            <p className="text-2xl font-extrabold text-gray-800">${avgPrice.toFixed(2)}</p>
          </div>
          <div className="p-4 bg-gray-50 border rounded-xl text-center">
            <p className="text-xs text-gray-500 font-bold mb-1">보유 수량</p>
            <p className="text-2xl font-extrabold text-gray-800">{totalQty}주</p>
          </div>
        </div>

        {/* 매수/매도 가이드 라인 */}
        <h2 className="text-lg font-bold mb-4">오늘의 LOC 예약 주문 가이드</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 매수 가이드 */}
          <div className="p-6 bg-red-50 border border-red-100 rounded-xl">
            <h3 className="font-bold text-red-600 mb-4">매수 가이드 (1회 시도액: ${dailyAmount.toFixed(2)})</h3>
            {isZeroT ? (
              <p className="text-sm font-semibold text-gray-700">현재 종가 대비 10~15% 상향된 가격으로 <br/>1회 매수 시도액 전체 LOC 매수 예약</p>
            ) : (
              <ul className="text-sm font-semibold text-gray-700 space-y-2">
                <li>• 별지점 LOC (${(starPrice - 0.01).toFixed(2)}): <span className="text-red-500 font-bold">${isFirstHalf ? (dailyAmount * 0.5).toFixed(2) : dailyAmount.toFixed(2)}</span> 배정</li>
                {isFirstHalf && <li>• 평단가 LOC (${avgPrice.toFixed(2)}): <span className="text-red-500 font-bold">${(dailyAmount * 0.5).toFixed(2)}</span> 배정</li>}
              </ul>
            )}
          </div>

          {/* 매도 가이드 */}
          <div className="p-6 bg-blue-50 border border-blue-100 rounded-xl">
            <h3 className="font-bold text-blue-600 mb-4">매도 가이드</h3>
            {isZeroT ? (
              <p className="text-sm font-semibold text-gray-700">보유 수량이 없어 매도를 진행하지 않습니다.</p>
            ) : (
              <ul className="text-sm font-semibold text-gray-700 space-y-2">
                <li>• 쿼터 매도 (LOC): <span className="text-blue-500 font-bold">${starPrice.toFixed(2)}</span>에 {Math.floor(totalQty * 0.25)}주 예약</li>
                <li>• 수익 실현 (지정가): <span className="text-blue-500 font-bold">${sellTargetPrice.toFixed(2)}</span>에 {totalQty - Math.floor(totalQty * 0.25)}주 예약</li>
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* 거래 입력 폼 */}
      <div className="max-w-4xl mx-auto bg-white p-8 rounded-xl shadow-sm border">
        <h2 className="text-lg font-bold mb-4">실제 체결 내역 직접 입력</h2>
        <form onSubmit={handleTradeSubmit} className="flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-semibold text-gray-700 mb-1">거래 유형 (T값 알고리즘)</label>
            <select value={tradeType} onChange={(e) => setTradeType(e.target.value)} className="w-full p-2 border rounded-lg bg-gray-50 outline-none">
              <option value="BUY_FULL">전액 매수 체결 (T = T + 1)</option>
              <option value="BUY_HALF">절반 매수 체결 (T = T + 0.5)</option>
              <option value="SELL_QUARTER">쿼터 매도 체결 (T = T * 0.75)</option>
            </select>
          </div>
          <div className="w-1/4">
            <label className="block text-sm font-semibold text-gray-700 mb-1">체결 단가 ($)</label>
            <input type="number" step="0.01" value={tradePrice} onChange={(e) => setTradePrice(e.target.value)} placeholder="예: 45.30" className="w-full p-2 border rounded-lg outline-none" />
          </div>
          <div className="w-1/4">
            <label className="block text-sm font-semibold text-gray-700 mb-1">체결 수량 (주)</label>
            <input type="number" value={tradeQty} onChange={(e) => setTradeQty(e.target.value)} placeholder="예: 12" className="w-full p-2 border rounded-lg outline-none" />
          </div>
          <button type="submit" className="px-6 py-2 bg-black text-white font-bold rounded-lg hover:bg-gray-800 transition h-[42px]">
            기록 저장
          </button>
        </form>
      </div>
    </div>
  );
}