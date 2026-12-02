'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function PortfolioDetail() {
  const router = useRouter();
  const params = useParams();
  const portfolioId = params?.id;
  
  const [portfolio, setPortfolio] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  
  const [currentPrice, setCurrentPrice] = useState(null);
  const [priceLoading, setPriceLoading] = useState(true);

  const [tradeType, setTradeType] = useState('BUY_FULL');
  const [tradePrice, setTradePrice] = useState('');
  const [tradeQty, setTradeQty] = useState('');

  const fetchDetail = async () => {
    if (!portfolioId) return;
    const { data, error } = await supabase
      .from('portfolios')
      .select('*')
      .eq('id', portfolioId)
      .single();
      
    if (error) setErrorMsg(error.message);
    else setPortfolio(data);
  };

  useEffect(() => {
    fetchDetail();
  }, [portfolioId]);

  useEffect(() => {
    if (!portfolio) return;
    const fetchCurrentPrice = async () => {
      try {
        setPriceLoading(true);
        const res = await fetch('/api/nh-price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticker: portfolio.ticker })
        });
        if (!res.ok) throw new Error("서버 통신 오류");
        const data = await res.json();
        
        if (data.price) setCurrentPrice(data.price);
        else throw new Error("가격 정보를 가져오지 못했습니다.");
      } catch (err) {
        console.error("가격 연동 에러:", err);
        setCurrentPrice(0);
      } finally {
        setPriceLoading(false);
      }
    };
    fetchCurrentPrice();
  }, [portfolio]);

  if (errorMsg) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-xl shadow-md border max-w-md w-full">
          <p className="text-red-600 font-extrabold text-lg mb-2">데이터 로드 실패 🚨</p>
          <p className="text-gray-600 text-sm mb-6">{errorMsg}</p>
          <button onClick={() => router.push('/')} className="px-4 py-2 w-full bg-black text-white font-bold rounded-lg hover:bg-gray-800">
            대시보드로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  if (!portfolio) return <div className="min-h-screen flex items-center justify-center font-bold text-gray-500">데이터를 분석 중입니다...</div>;

  // ==========================================
  // 계산 로직 (수수료 배제됨)
  // ==========================================
  const t = Number(portfolio.current_t);
  const d = Number(portfolio.division_count);
  const progressPercent = Math.min((t / d) * 100, 100);
  
  const totalSeed = Number(portfolio.total_seed);
  const usedSeed = Number(portfolio.used_seed);
  const remainSeed = totalSeed - usedSeed;
  const avgPrice = Number(portfolio.avg_price);
  const totalQty = Number(portfolio.total_quantity);
  const isTQQQ = portfolio.ticker === 'TQQQ';
  const is20Div = d === 20;
  
  // 목표 수익률 문자열
  const targetYield = isTQQQ ? '+15%' : '+20%';

  const alpha = isTQQQ ? 15 : 20;
  const beta = isTQQQ ? (is20Div ? 1.5 : 0.75) : (is20Div ? 2 : 1);
  const starPercent = alpha - (beta * t);
  const starPrice = avgPrice * (1 + (starPercent / 100));

  const dailyAmount = d - t > 0 ? remainSeed / (d - t) : 0;
  const isFirstHalf = t < (d / 2);
  const isZeroT = t === 0;
  const sellTargetPrice = isTQQQ ? avgPrice * 1.15 : avgPrice * 1.20;

  // --- 폭락장 대비 추가 매수 계산 ---
  let baseQty = 0;
  let extraOrders = [];
  
  if (currentPrice > 0 && dailyAmount > 0) {
     baseQty = Math.floor(dailyAmount / currentPrice);
     let i = 1;
     while (true) {
         let extraQty = baseQty + i;
         let calcPrice = dailyAmount / extraQty;
         
         if (calcPrice < currentPrice * 0.9) {
             break;
         }
         extraOrders.push({ price: calcPrice, qty: 1 });
         i++;
         if (i > 15) break; 
     }
  }

  const handleTradeSubmit = async (e) => {
    e.preventDefault();
    if (!tradePrice || !tradeQty) return alert('체결 단가와 수량을 입력해주세요.');

    const price = Number(tradePrice);
    const qty = Number(tradeQty);
    let newT = t;
    let newUsedSeed = usedSeed;
    let newAvgPrice = avgPrice;
    let newTotalQty = totalQty;

    // 수수료 없이 순수 체결 단가와 수량으로만 평단가 및 사용 시드 계산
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

    const { error: updateError } = await supabase.from('portfolios').update({
        current_t: newT, used_seed: newUsedSeed, avg_price: newAvgPrice, total_quantity: newTotalQty
      }).eq('id', portfolio.id);

    if (!updateError) {
      await supabase.from('trade_logs').insert([{
        portfolio_id: portfolio.id, trade_date: new Date().toISOString().split('T')[0], trade_type: tradeType, price: price, quantity: qty, t_change: newT - t
      }]);
      alert('기록이 저장되었습니다.');
      setTradePrice(''); setTradeQty(''); fetchDetail(); 
    } else {
      alert('오류: ' + updateError.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10 text-gray-800">
      
      {/* 최상단 네비게이션 */}
      <div className="max-w-6xl mx-auto mb-6 flex justify-between items-center">
        <button onClick={() => router.push('/')} className="px-4 py-2 bg-white border rounded-lg text-sm font-bold shadow-sm hover:bg-gray-100">
          ← 대시보드로 돌아가기
        </button>
        <div className="flex items-center gap-3 bg-gray-900 text-white px-5 py-2.5 rounded-xl shadow-md border border-gray-700">
          <span className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse"></span>
          <span className="text-sm font-bold opacity-80">{portfolio.ticker} 실시간 현재가:</span>
          <span className="font-black text-lg text-green-300">
            {priceLoading ? '로딩 중...' : currentPrice ? `$${currentPrice.toFixed(2)}` : '연결 실패'}
          </span>
        </div>
      </div>

      <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-6">
        
        {/* 좌측 메인 패널 */}
        <div className="flex-1 flex flex-col gap-6">
            
          {/* 진행 상황 및 시드 현황 블록 */}
          <div className="bg-white p-8 rounded-xl shadow-sm border">
              <div className="flex justify-between items-center mb-2">
                  <h2 className="text-lg font-bold">진행 상황</h2>
                  <span className="text-sm text-gray-500 font-bold">{progressPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-3 mb-8 overflow-hidden">
                <div className="bg-blue-600 h-3 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }}></div>
              </div>

              <div className="flex justify-between items-center border-b pb-6 mb-6">
                  <div className="w-1/2">
                      <p className="text-xs text-gray-400 font-bold mb-1">시드</p>
                      <p className="text-3xl font-extrabold">{totalSeed.toLocaleString()} <span className="text-sm font-semibold text-gray-400">USD</span></p>
                  </div>
                  <div className="w-1/2">
                      <p className="text-xs text-gray-400 font-bold mb-1">사용한 시드</p>
                      <p className="text-3xl font-extrabold">{usedSeed.toLocaleString(undefined, {minimumFractionDigits: 3, maximumFractionDigits: 3})} <span className="text-sm font-semibold text-gray-400">USD</span></p>
                  </div>
              </div>

              <div className="flex justify-between items-center">
                  <div className="w-1/3">
                      <p className="text-xs text-gray-400 font-bold mb-1">매입 금액</p>
                      <p className="text-2xl font-extrabold">{(avgPrice * totalQty).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})} <span className="text-sm font-semibold text-gray-400">USD</span></p>
                  </div>
                  <div className="w-1/3">
                      <p className="text-xs text-gray-400 font-bold mb-1">평단가</p>
                      <p className="text-2xl font-extrabold">{avgPrice.toFixed(2)} <span className="text-sm font-semibold text-gray-400">USD</span></p>
                  </div>
                  <div className="w-1/3">
                      <p className="text-xs text-gray-400 font-bold mb-1">보유 수량</p>
                      <p className="text-2xl font-extrabold">{totalQty} <span className="text-sm font-semibold text-gray-400">주</span></p>
                  </div>
              </div>
          </div>

          {/* 무한 매수법 가이드 패널 */}
          <div className="bg-white p-8 rounded-xl shadow-sm border">
            <h2 className="text-lg font-bold mb-6">무한 매수법 가이드</h2>
            
            <div className="flex items-center gap-6 mb-8">
                <div className="flex items-center gap-4">
                     <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-md">CURRENT STATE</span>
                     <span className="font-extrabold text-xl">{isZeroT ? "최초 대기" : (isFirstHalf ? "전반전" : "후반전")}</span>
                </div>
                <div className="flex-1 flex justify-end gap-6">
                    <div className="text-center">
                        <p className="text-xs text-orange-500 font-bold mb-1 bg-orange-50 inline-block px-2 rounded">T 값</p>
                        <p className="text-2xl font-extrabold">{t.toFixed(3)}<span className="text-sm text-gray-400 ml-1">회</span></p>
                    </div>
                    <div className="text-center">
                        <p className="text-xs text-blue-500 font-bold mb-1 bg-blue-50 inline-block px-2 rounded">★ Star 값</p>
                        <p className="text-2xl font-extrabold">{isZeroT ? "-" : starPercent.toFixed(2)}<span className="text-sm text-gray-400 ml-1">%</span></p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* 매수 가이드 */}
              <div className="border border-red-100 bg-red-50/30 rounded-xl p-6 relative">
                  <p className="text-red-500 text-sm font-bold absolute -top-3 left-4 bg-white px-2 border border-red-100 rounded-md">매수 가이드</p>
                  
                  {isZeroT ? (
                      <div className="mt-4">
                          <p className="text-sm text-gray-600 mb-2">1회 시도액 전액 예약 매수</p>
                          <p className="text-3xl font-extrabold text-red-600">${dailyAmount.toFixed(2)}</p>
                      </div>
                  ) : (
                      <div className="mt-4 flex flex-col gap-4">
                           {/* 별지점 LOC */}
                          <div>
                              <p className="text-xs text-red-400 font-bold mb-1">LOC ★ {starPercent.toFixed(2)}%</p>
                              <div className="flex items-baseline gap-2">
                                  <p className="text-3xl font-extrabold text-red-600">${(starPrice - 0.01).toFixed(2)}</p>
                                  <p className="text-gray-500 font-bold">x <span className="text-red-600">
                                      {isFirstHalf ? Math.floor((dailyAmount * 0.5) / (starPrice - 0.01)) : Math.floor(dailyAmount / (starPrice - 0.01))}주
                                  </span></p>
                              </div>
                              <p className="text-xs text-gray-400 mt-1">배정 시드: ${isFirstHalf ? (dailyAmount * 0.5).toFixed(2) : dailyAmount.toFixed(2)}</p>
                          </div>
                          
                           {/* 평단가 LOC (전반전) */}
                          {isFirstHalf && (
                              <div className="mt-2 border-t border-red-100 pt-4">
                                  <p className="text-xs text-red-400 font-bold mb-1">LOC 평단가</p>
                                  <div className="flex items-baseline gap-2">
                                      <p className="text-2xl font-extrabold text-red-600">${avgPrice.toFixed(2)}</p>
                                      <p className="text-gray-500 font-bold">x <span className="text-red-600">
                                          {Math.floor((dailyAmount * 0.5) / avgPrice)}주
                                      </span></p>
                                  </div>
                                  <p className="text-xs text-gray-400 mt-1">배정 시드: ${(dailyAmount * 0.5).toFixed(2)}</p>
                              </div>
                          )}

                          {/* 폭락장 대비 추가 매수 로직 출력 */}
                          {!isFirstHalf && extraOrders.length > 0 && (
                               <div className="mt-2 border-t border-red-100 pt-4">
                                   <p className="text-xs text-green-600 font-bold mb-2 bg-green-100 inline-block px-2 rounded">+@ 폭락장 대비 추가 매수</p>
                                   <ul className="text-sm text-gray-500 font-semibold space-y-1">
                                       {extraOrders.map((order, idx) => (
                                           <li key={idx}>- LOC ${order.price.toFixed(2)} x 1주</li>
                                       ))}
                                   </ul>
                               </div>
                          )}
                      </div>
                  )}
              </div>

              {/* 매도 가이드 */}
              <div className="border border-blue-100 bg-blue-50/30 rounded-xl p-6 relative">
                  <p className="text-blue-500 text-sm font-bold absolute -top-3 left-4 bg-white px-2 border border-blue-100 rounded-md">매도 가이드</p>
                  
                  {isZeroT ? (
                      <p className="text-sm text-gray-500 mt-4 font-semibold">보유 수량이 없어 매도를 진행하지 않습니다.</p>
                  ) : (
                      <div className="mt-4 flex flex-col gap-6">
                           <div>
                              <p className="text-xs text-blue-400 font-bold mb-1">LOC ★ {starPercent.toFixed(2)}%</p>
                              <div className="flex items-baseline gap-2">
                                  <p className="text-3xl font-extrabold text-blue-600">${starPrice.toFixed(2)}</p>
                                  <p className="text-gray-500 font-bold">x <span className="text-blue-600">{Math.floor(totalQty * 0.25)}주</span></p>
                              </div>
                          </div>
                          
                           <div>
                              <p className="text-xs text-blue-400 font-bold mb-1">지정가 {targetYield}</p>
                              <div className="flex items-baseline gap-2">
                                  <p className="text-3xl font-extrabold text-blue-600">${sellTargetPrice.toFixed(2)}</p>
                                  <p className="text-gray-500 font-bold">x <span className="text-blue-600">{totalQty - Math.floor(totalQty * 0.25)}주</span></p>
                              </div>
                          </div>
                      </div>
                  )}
              </div>

            </div>
          </div>
          
           {/* 체결 내역 입력 폼 (하단) */}
          <div className="bg-white p-8 rounded-xl shadow-sm border">
            <h2 className="text-sm font-bold mb-4 text-gray-500">실제 체결 내역 입력</h2>
            <form onSubmit={handleTradeSubmit} className="flex gap-4 items-end">
              <div className="flex-1">
                <select value={tradeType} onChange={(e) => setTradeType(e.target.value)} className="w-full p-3 border rounded-lg bg-gray-50 outline-none font-semibold text-sm">
                  <option value="BUY_FULL">전액 매수 체결 (T = T + 1)</option>
                  <option value="BUY_HALF">절반 매수 체결 (T = T + 0.5)</option>
                  <option value="SELL_QUARTER">쿼터 매도 체결 (T = T * 0.75)</option>
                </select>
              </div>
              <div className="w-1/4">
                <input type="number" step="0.01" value={tradePrice} onChange={(e) => setTradePrice(e.target.value)} placeholder="단가 ($)" className="w-full p-3 border rounded-lg outline-none font-semibold text-sm" />
              </div>
              <div className="w-1/4">
                <input type="number" value={tradeQty} onChange={(e) => setTradeQty(e.target.value)} placeholder="수량 (주)" className="w-full p-3 border rounded-lg outline-none font-semibold text-sm" />
              </div>
              <button type="submit" className="px-6 py-3 bg-black text-white font-bold rounded-lg hover:bg-gray-800 transition text-sm">
                저장
              </button>
            </form>
          </div>
        </div>

        {/* 우측 설정 & 목표치 사이드바 */}
        <div className="w-full lg:w-80 flex flex-col gap-6">
            
            {/* 설정 & 목표치 패널 (수수료, 통화 단위 제거됨) */}
            <div className="bg-white p-6 rounded-xl shadow-sm border">
                <h3 className="font-bold text-gray-800 mb-6 border-b pb-2">설정 & 목표치</h3>
                <ul className="space-y-4 text-sm font-semibold text-gray-600">
                    <li className="flex justify-between">
                        <span>분할 일수</span>
                        <span className="text-black font-extrabold">{d} Days</span>
                    </li>
                    <li className="flex justify-between">
                        <span>1회 투자금</span>
                        <span className="text-black font-extrabold">{dailyAmount > 0 ? dailyAmount.toFixed(2) : 0} USD</span>
                    </li>
                    <li className="flex justify-between">
                        <span>목표 수익률</span>
                        <span className="text-blue-600 font-extrabold">{targetYield}</span>
                    </li>
                </ul>
            </div>
            
        </div>
      </div>
    </div>
  );
}