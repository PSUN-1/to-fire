'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState, Suspense } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, ReferenceLine, Tooltip } from 'recharts';
import { ChevronDown, MoreVertical, Edit2, Trash2, X } from 'lucide-react';
import Image from 'next/image'; 

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const CustomTooltip = ({ active, payload, label, prefix = '$' }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border rounded-xl shadow-lg z-50">
        <p className="text-gray-500 text-xs font-bold mb-1">{label}</p>
        <p className="text-indigo-600 font-extrabold text-lg">
          {prefix === '$' ? `$${payload[0].value.toFixed(2)}` : `${payload[0].value}점`}
        </p>
      </div>
    );
  }
  return null;
};

function PortfolioContent() {
  const router = useRouter();
  const params = useParams();
  const portfolioId = params?.id;
  
  const [portfolio, setPortfolio] = useState(null);
  const [tradeLogs, setTradeLogs] = useState([]); 
  const [errorMsg, setErrorMsg] = useState('');
  
  const [currentPrice, setCurrentPrice] = useState(null);
  const [priceLoading, setPriceLoading] = useState(true);

  // === 모달 상태 ===
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCycleEndModalOpen, setIsCycleEndModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // === 거래 폼 상태 ===
  const [tradeType, setTradeType] = useState('BUY'); 
  const [tradeDate, setTradeDate] = useState(new Date().toISOString().split('T')[0]);
  const [tradePrice, setTradePrice] = useState('');
  const [tradeQty, setTradeQty] = useState('');
  const [tChangeValue, setTChangeValue] = useState(1); 

  // === 이름 수정 폼 상태 ===
  const [editName, setEditName] = useState('');

  // === 차트 상태 ===
  const [chartPeriod, setChartPeriod] = useState('1년');
  const [chartDropdownOpen, setChartDropdownOpen] = useState(false);
  const [stockData, setStockData] = useState([]);
  const [stockLoading, setStockLoading] = useState(true);
  const [stats, setStats] = useState({ low: 0, high: 0, current: 0, diffRate: 0 });

  const [fgiData, setFgiData] = useState([]);
  const [fgiCurrent, setFgiCurrent] = useState({ score: 0, text: '로딩중' });
  const [fgiLoading, setFgiLoading] = useState(true);

  const fetchDetailAndLogs = async () => {
    if (!portfolioId) return;
    const { data: pfData, error: pfError } = await supabase.from('portfolios').select('*').eq('id', portfolioId).single();
    if (pfError) { setErrorMsg(pfError.message); return; }
    setPortfolio(pfData);
    setEditName(pfData.name); // 수정 모달 초기값 설정

    // 거래 내역: 번호 매기기를 위해 과거순(오름차순)으로 가져온 뒤 프론트에서 뒤집어 보여줄 수 있도록 함
    // 또는 그냥 가져와서 처리
    const { data: logsData } = await supabase.from('trade_logs').select('*').eq('portfolio_id', portfolioId).order('created_at', { ascending: true });
    
    if (logsData) {
        setTradeLogs(logsData);
        // 사이클 종료 판정 (최초 대기 상태 제외)
        if (pfData.total_quantity === 0 && Number(pfData.used_seed) > 0 && logsData.length > 0) {
            setIsCycleEndModalOpen(true);
        } else {
            setIsCycleEndModalOpen(false);
        }
    }
  };

  useEffect(() => { fetchDetailAndLogs(); }, [portfolioId]);

  // 실시간 현재가 로드
  useEffect(() => {
    if (!portfolio) return;
    const fetchCurrentPrice = async () => {
      try {
        setPriceLoading(true);
        const res = await fetch('/api/nh-price', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticker: portfolio.ticker }) });
        const data = await res.json();
        if (data.price) setCurrentPrice(data.price);
      } catch (err) { setCurrentPrice(0); }
      finally { setPriceLoading(false); }
    };
    fetchCurrentPrice();
  }, [portfolio]);

  // 차트 로드
  useEffect(() => {
    if (!portfolio?.ticker) return;
    const fetchStockData = async () => {
      setStockLoading(true);
      try {
        const res = await fetch(`/api/stock-history?ticker=${portfolio.ticker}&period=${chartPeriod}`);
        const json = await res.json();
        if (json.data && json.data.length > 0) {
          setStockData(json.data);
          const prices = json.data.map(d => d.price);
          const current = prices[prices.length - 1];
          const firstPrice = prices[0];
          setStats({ low: Math.min(...prices), high: Math.max(...prices), current: current, diffRate: ((current - firstPrice) / firstPrice) * 100 });
        }
      } catch (err) { console.error(err); }
      setStockLoading(false);
    };
    fetchStockData();
  }, [portfolio?.ticker, chartPeriod]);

  // FGI 로드
  useEffect(() => {
    const fetchFgiData = async () => {
      setFgiLoading(true);
      try {
        const res = await fetch('/api/fgi-history');
        const json = await res.json();
        if (json.success) {
          setFgiData(json.history);
          const r = json.current.rating;
          let k = '중립';
          if (r === 'extreme fear') k = '극단적 공포'; else if (r === 'fear') k = '공포'; else if (r === 'greed') k = '탐욕'; else if (r === 'extreme greed') k = '극단적 탐욕';
          setFgiCurrent({ score: json.current.score, text: k });
        }
      } catch (err) { console.error(err); }
      setFgiLoading(false);
    };
    fetchFgiData();
  }, []);

  if (errorMsg) return <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6"><div className="bg-white p-8 rounded-xl shadow-md border text-center text-red-600 font-extrabold">{errorMsg}</div></div>;
  if (!portfolio) return <div className="min-h-screen flex items-center justify-center font-bold text-gray-500">데이터를 분석 중입니다...</div>;

  // ==========================================
  // 계산 로직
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
  const targetYield = isTQQQ ? '+15%' : '+20%';

  const alpha = isTQQQ ? 15 : 20;
  const beta = isTQQQ ? (is20Div ? 1.5 : 0.75) : (is20Div ? 2 : 1);
  const starPercent = alpha - (beta * t);
  const starPrice = avgPrice * (1 + (starPercent / 100));
  const dailyAmount = d - t > 0 ? remainSeed / (d - t) : 0;
  const isFirstHalf = t < (d / 2);
  const isZeroT = t === 0;
  const sellTargetPrice = isTQQQ ? avgPrice * 1.15 : avgPrice * 1.20;

  // 사이클 종료 요약용 계산
  let totalSellAmount = 0;
  if (tradeLogs.length > 0) {
      tradeLogs.forEach(log => {
          if (log.trade_type.startsWith('SELL')) totalSellAmount += (log.price * log.quantity);
      });
  }
  const totalProfit = totalSellAmount - usedSeed;
  const operatingYield = usedSeed > 0 ? (totalProfit / usedSeed) * 100 : 0;
  const seedYield = totalSeed > 0 ? (totalProfit / totalSeed) * 100 : 0;
  
  let periodString = "-";
  if (tradeLogs.length > 0) {
      periodString = `${tradeLogs[0].trade_date} ~ ${tradeLogs[tradeLogs.length - 1].trade_date}`;
  }

  // 폭락장 계산
  let baseQty = 0;
  let extraOrders = [];
  if (currentPrice > 0 && dailyAmount > 0) {
     baseQty = Math.floor(dailyAmount / currentPrice);
     let i = 1;
     while (true) {
         let calcPrice = dailyAmount / (baseQty + i);
         if (calcPrice < currentPrice * 0.9) break;
         extraOrders.push({ price: calcPrice, qty: 1 });
         i++;
         if (i > 15) break; 
     }
  }

  // ==========================================
  // 핸들러 함수들
  // ==========================================
  
  // 1. 거래 내역 제출
  const handleTradeSubmit = async () => {
    if (!tradePrice || !tradeQty) return alert('체결 단가와 수량을 입력해주세요.');
    const price = Number(tradePrice), qty = Number(tradeQty);
    let newT = t, newUsedSeed = usedSeed, newAvgPrice = avgPrice, newTotalQty = totalQty;
    let dbTradeTypeString = '';

    if (tradeType === 'BUY') {
      newT = t + tChangeValue; 
      newUsedSeed += (price * qty);
      newAvgPrice = totalQty + qty > 0 ? ((avgPrice * totalQty) + (price * qty)) / (totalQty + qty) : price;
      newTotalQty += qty;
      dbTradeTypeString = tChangeValue === 1 ? 'BUY_FULL' : (tChangeValue === 0.5 ? 'BUY_HALF' : 'BUY_EXTRA');
    } else {
      newT = t * tChangeValue; 
      newTotalQty -= qty;
      dbTradeTypeString = tChangeValue === 0.75 ? 'SELL_QUARTER' : 'SELL_TARGET';
    }

    const { error: updateError } = await supabase.from('portfolios').update({ current_t: newT, used_seed: newUsedSeed, avg_price: newAvgPrice, total_quantity: newTotalQty }).eq('id', portfolio.id);
    if (!updateError) {
      await supabase.from('trade_logs').insert([{ portfolio_id: portfolio.id, trade_date: tradeDate, trade_type: dbTradeTypeString, price: price, quantity: qty, t_change: newT - t }]);
      setTradePrice(''); setTradeQty(''); setIsModalOpen(false); fetchDetailAndLogs(); 
    } else alert('오류: ' + updateError.message);
  };

  // 2. 거래 내역 롤백(삭제) 기능
  const handleTradeDelete = async (log) => {
    if (!confirm('이 거래 내역을 삭제하시겠습니까? 관련 평단가와 수량이 롤백됩니다.')) return;
    
    // 현재 포트폴리오 상태에서 이 거래가 미쳤던 영향을 역산하여 빼줍니다.
    let newT = t - log.t_change;
    let newUsedSeed = usedSeed;
    let newAvgPrice = avgPrice;
    let newTotalQty = totalQty;

    if (log.trade_type.startsWith('BUY')) {
        // 매수 롤백
        newUsedSeed -= (log.price * log.quantity);
        newTotalQty -= log.quantity;
        // 남은 수량이 있으면 과거 평단가 역산 (총 매입금액 / 남은 수량)
        // 안전 장치: 음수가 되거나 0이 되면 초기화
        if (newTotalQty > 0) {
            newAvgPrice = ((avgPrice * totalQty) - (log.price * log.quantity)) / newTotalQty;
        } else {
            newAvgPrice = 0;
            newUsedSeed = 0;
            newT = 0;
        }
    } else {
        // 매도 롤백 (팔았던 걸 다시 가져옴)
        newTotalQty += log.quantity;
        // 매도는 평단가와 used_seed에 영향을 주지 않으므로 수량과 T값만 롤백됨
        // 단, T값은 곱하기로 줄어들었으므로 덧셈이 아닌 나눗셈으로 역산해야 정확하지만
        // 현재 DB 구조상 t_change에 변동값(빼기 값)이 저장되어 있으므로 -t_change 로 롤백 가능함
    }

    // DB 업데이트
    const { error: updateError } = await supabase.from('portfolios').update({ current_t: newT, used_seed: newUsedSeed, avg_price: newAvgPrice, total_quantity: newTotalQty }).eq('id', portfolio.id);
    
    if (!updateError) {
        await supabase.from('trade_logs').delete().eq('id', log.id);
        fetchDetailAndLogs(); // 화면 갱신
    } else {
        alert('삭제 중 오류가 발생했습니다.');
    }
  };

  // 3. 포트폴리오 삭제
  const handleDeletePortfolio = async () => {
      if (!confirm('정말로 이 포트폴리오를 삭제하시겠습니까? 모든 거래 내역도 함께 삭제됩니다.')) return;
      const { error } = await supabase.from('portfolios').delete().eq('id', portfolio.id);
      if (!error) {
          alert('삭제되었습니다.');
          router.push('/');
      } else {
          alert('오류: ' + error.message);
      }
  }

  // 4. 이름 수정 저장
  const handleEditSave = async () => {
      if (!editName.trim()) return alert('이름을 입력해주세요.');
      const { error } = await supabase.from('portfolios').update({ name: editName }).eq('id', portfolio.id);
      if (!error) {
          setIsEditModalOpen(false);
          setDropdownOpen(false);
          fetchDetailAndLogs();
      } else {
          alert('수정 중 오류 발생: ' + error.message);
      }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10 text-gray-800">
      
      {/* 최상단 네비게이션 & 제목 영역 */}
      <div className="max-w-6xl mx-auto mb-8 flex justify-between items-center relative">
        <button onClick={() => router.push('/')} className="px-4 py-2 bg-white border rounded-lg text-sm font-bold shadow-sm hover:bg-gray-100">← 대시보드로 돌아가기</button>
        
        {/* 수정/삭제 드롭다운 메뉴 추가 */}
        <div className="absolute right-0 top-0">
            <button onClick={() => setDropdownOpen(!dropdownOpen)} className="p-2 rounded-full hover:bg-gray-200 transition">
                <MoreVertical size={24} className="text-gray-500"/>
            </button>
            {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-32 bg-white border rounded-xl shadow-lg z-20 overflow-hidden">
                    <button onClick={() => setIsEditModalOpen(true)} className="w-full text-left px-4 py-3 hover:bg-gray-50 text-sm font-bold text-gray-700 flex items-center gap-2 border-b">
                        <Edit2 size={14}/> 수정하기
                    </button>
                    <button onClick={handleDeletePortfolio} className="w-full text-left px-4 py-3 hover:bg-red-50 text-sm font-bold text-red-600 flex items-center gap-2">
                        <Trash2 size={14}/> 삭제하기
                    </button>
                </div>
            )}
        </div>
      </div>

      {/* 포트폴리오 타이틀 중앙 배치 (새로 추가) */}
      <div className="max-w-6xl mx-auto mb-8 text-center flex flex-col items-center">
          <div className="flex items-center gap-3 mb-2">
              <h1 className="text-4xl font-black">{portfolio.name}</h1>
              <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-full">Ver. 4</span>
          </div>
          <p className="text-sm font-bold text-gray-400">{portfolio.ticker} 무한매수법</p>
      </div>


      <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-6">
        {/* === 좌측 메인 패널 === */}
        <div className="flex-1 flex flex-col gap-6">
          {/* 1. 진행 상황 및 시드 현황 */}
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

          {/* 2. 무한 매수법 가이드 패널 */}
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
              <div className="border border-red-100 bg-red-50/30 rounded-xl p-6 relative">
                  <p className="text-red-500 text-sm font-bold absolute -top-3 left-4 bg-white px-2 border border-red-100 rounded-md">매수 가이드</p>
                  {isZeroT ? (
                      <div className="mt-4"><p className="text-sm text-gray-600 mb-2">1회 시도액 전액 예약 매수</p><p className="text-3xl font-extrabold text-red-600">${dailyAmount.toFixed(2)}</p></div>
                  ) : (
                      <div className="mt-4 flex flex-col gap-4">
                          <div>
                              <p className="text-xs text-red-400 font-bold mb-1">LOC ★ {starPercent.toFixed(2)}%</p>
                              <div className="flex items-baseline gap-2">
                                  <p className="text-3xl font-extrabold text-red-600">${(starPrice - 0.01).toFixed(2)}</p>
                                  <p className="text-gray-500 font-bold">x <span className="text-red-600">{isFirstHalf ? Math.floor((dailyAmount * 0.5) / (starPrice - 0.01)) : Math.floor(dailyAmount / (starPrice - 0.01))}주</span></p>
                              </div>
                          </div>
                          {isFirstHalf && (
                              <div className="mt-2 border-t border-red-100 pt-4">
                                  <p className="text-xs text-red-400 font-bold mb-1">LOC 평단가</p>
                                  <div className="flex items-baseline gap-2">
                                      <p className="text-2xl font-extrabold text-red-600">${avgPrice.toFixed(2)}</p>
                                      <p className="text-gray-500 font-bold">x <span className="text-red-600">{Math.floor((dailyAmount * 0.5) / avgPrice)}주</span></p>
                                  </div>
                              </div>
                          )}
                          {!isFirstHalf && extraOrders.length > 0 && (
                               <div className="mt-2 border-t border-red-100 pt-4">
                                   <p className="text-xs text-green-600 font-bold mb-2 bg-green-100 inline-block px-2 rounded">+@ 폭락장 대비 추가 매수</p>
                                   <ul className="text-sm text-gray-500 font-semibold space-y-1">
                                       {extraOrders.map((order, idx) => <li key={idx}>- LOC ${order.price.toFixed(2)} x 1주</li>)}
                                   </ul>
                               </div>
                          )}
                      </div>
                  )}
              </div>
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
          
          {/* 3. 거래 내역 히스토리 (넘버링 및 삭제 기능 추가) */}
          <div className="bg-white p-8 rounded-xl shadow-sm border">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold">거래 내역</h2>
                <button onClick={() => { setTradeType('BUY'); setTChangeValue(1); setIsModalOpen(true); }} className="px-4 py-2 bg-black text-white text-sm font-bold rounded-lg hover:bg-gray-800 transition flex items-center gap-2">
                  <span className="text-lg leading-none">+</span> 직접 입력
                </button>
            </div>
            {tradeLogs.length === 0 ? (
                <div className="text-center text-gray-400 py-10 font-semibold border-t">아직 기록된 거래가 없습니다.</div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                                <th className="p-4 font-bold border-b text-center w-12">NO</th>
                                <th className="p-4 font-bold border-b">날짜</th>
                                <th className="p-4 font-bold border-b text-center">구분</th>
                                <th className="p-4 font-bold border-b text-right">체결가</th>
                                <th className="p-4 font-bold border-b text-right">수량</th>
                                <th className="p-4 font-bold border-b text-right">거래금액</th>
                                <th className="p-4 font-bold border-b w-10"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {/* 최신 내역이 위로 오도록 뒤집어서 맵핑 (번호는 역순 렌더링) */}
                            {[...tradeLogs].reverse().map((log, reversedIndex) => {
                                const isBuy = log.trade_type.startsWith('BUY');
                                let sellMultiplierText = '';
                                if (!isBuy) {
                                  if (log.trade_type === 'SELL_QUARTER') sellMultiplierText = '×0.75';
                                  else if (log.trade_type === 'SELL_TARGET') sellMultiplierText = '×0.25';
                                  else sellMultiplierText = '매도'; 
                                }
                                // 실제 DB 생성 순서(오름차순 배열) 기반 고유 번호 계산
                                const realOrderNo = tradeLogs.length - reversedIndex;

                                return (
                                    <tr key={log.id} className="border-b last:border-0 hover:bg-gray-50 transition group">
                                        <td className="p-4 text-center text-xs font-bold text-gray-400">#{realOrderNo}</td>
                                        <td className="p-4 text-sm text-gray-600 font-semibold">{log.trade_date}</td>
                                        <td className="p-4 text-center">
                                            {isBuy ? (
                                                <span className="inline-flex items-center gap-1"><span className="bg-red-100 text-red-600 px-2 py-1 rounded text-xs font-bold">매수</span><span className="text-red-500 text-xs font-bold">T+{log.t_change}</span></span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1"><span className="bg-blue-100 text-blue-600 px-2 py-1 rounded text-xs font-bold">매도</span><span className="text-blue-500 text-xs font-bold">T{sellMultiplierText}</span></span>
                                            )}
                                        </td>
                                        <td className="p-4 text-right font-extrabold text-gray-800">${log.price.toFixed(2)}</td>
                                        <td className="p-4 text-right font-semibold text-gray-600">{log.quantity}주</td>
                                        <td className="p-4 text-right font-extrabold text-gray-800">${(log.price * log.quantity).toFixed(2)}</td>
                                        <td className="p-4 text-center">
                                            <button onClick={() => handleTradeDelete(log)} className="opacity-0 group-hover:opacity-100 p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition" title="기록 삭제 (자동 롤백)">
                                                <X size={16} strokeWidth={3} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
          </div>

          {/* 4. 종가 추이 차트 */}
          <div className="bg-white rounded-3xl p-8 shadow-sm border mt-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-extrabold text-gray-900">{portfolio.ticker} 종가 추이</h2>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <button onClick={() => setChartDropdownOpen(!chartDropdownOpen)} className="flex items-center gap-2 bg-purple-50 text-gray-700 px-4 py-2 rounded-xl font-bold hover:bg-purple-100 transition">
                    {chartPeriod} <ChevronDown size={16} />
                  </button>
                  {chartDropdownOpen && (
                    <div className="absolute right-0 top-12 w-32 bg-white border rounded-xl shadow-lg z-10 overflow-hidden">
                      <div className="max-h-64 overflow-y-auto">
                        {Array.from({length: 11}, (_, i) => i + 1).map(m => (
                          <button key={`${m}달`} onClick={() => {setChartPeriod(`${m}달`); setChartDropdownOpen(false);}} className="block w-full text-left px-4 py-2 hover:bg-gray-50 text-sm font-semibold text-gray-700">{m}달</button>
                        ))}
                        {Array.from({length: 10}, (_, i) => i + 1).map(y => (
                          <button key={`${y}년`} onClick={() => {setChartPeriod(`${y}년`); setChartDropdownOpen(false);}} className="block w-full text-left px-4 py-2 hover:bg-gray-50 text-sm font-semibold text-gray-700">{y}년</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <span className={`font-bold text-lg ${stats.diffRate >= 0 ? 'text-red-500' : 'text-blue-500'}`}>
                  {stats.diffRate > 0 ? '+' : ''}{stats.diffRate.toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="bg-purple-50/50 rounded-2xl p-4 text-center">
                <p className="text-xs font-bold text-gray-500 mb-1">{chartPeriod} 최저</p>
                <p className="text-2xl font-black text-gray-900">${stats.low.toFixed(2)}</p>
              </div>
              <div className="bg-purple-50 rounded-2xl p-4 text-center border border-purple-100">
                <p className="text-xs font-bold text-purple-400 mb-1">현재</p>
                <p className="text-2xl font-black text-indigo-500">${stats.current.toFixed(2)}</p>
              </div>
              <div className="bg-purple-50/50 rounded-2xl p-4 text-center">
                <p className="text-xs font-bold text-gray-500 mb-1">{chartPeriod} 최고</p>
                <p className="text-2xl font-black text-gray-900">${stats.high.toFixed(2)}</p>
              </div>
            </div>

            <div className="h-64 w-full">
              {stockLoading ? (
                <div className="w-full h-full flex items-center justify-center font-bold text-gray-400">데이터를 불러오는 중...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stockData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} dy={10} minTickGap={30} />
                    <YAxis domain={['dataMin - 2', 'dataMax + 2']} axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} tickFormatter={(value) => `$${value.toFixed(0)}`} />
                    <Tooltip content={<CustomTooltip prefix="$" />} />
                    {avgPrice > 0 && (
                      <ReferenceLine y={avgPrice} stroke="#d97706" strokeDasharray="5 5" label={{ position: 'insideTopLeft', value: `내 평단가 $${avgPrice.toFixed(2)}`, fill: '#d97706', fontSize: 12, fontWeight: 'bold' }} />
                    )}
                    <Area type="monotone" dataKey="price" stroke="#ef4444" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPrice)" activeDot={{ r: 6, fill: '#ef4444', stroke: '#fff', strokeWidth: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* 5. 공포 & 탐욕 지수 차트 */}
          <div className="bg-white rounded-3xl p-8 shadow-sm border mb-10 relative overflow-hidden">
            <div className="flex justify-between items-end mb-6 relative z-10">
              <div>
                <h2 className="text-xl font-bold text-gray-600 mb-4">공포 & 탐욕 지수</h2>
                <div className="flex items-baseline gap-4">
                  <span className="text-6xl font-black text-orange-500 tracking-tighter">{fgiCurrent.score}</span>
                  <span className="text-xl font-extrabold text-orange-500">{fgiCurrent.text}</span>
                </div>
              </div>
              <span className="text-gray-300 font-bold tracking-widest text-sm">CNN</span>
            </div>
            <div className="w-full h-4 rounded-full flex gap-1 mb-2 relative z-10 bg-gray-100">
              <div className="h-full bg-gradient-to-r from-red-500 via-orange-400 to-green-500 rounded-full transition-all duration-1000" style={{width: `${fgiCurrent.score}%`}}></div>
            </div>
            <div className="flex justify-between text-xs font-bold text-gray-400 mb-10 relative z-10 px-2">
              <span>극단적 공포</span><span>공포</span><span>중립</span><span>탐욕</span><span>극단적 탐욕</span>
            </div>
            <div className="h-48 w-full relative z-10">
              {fgiLoading ? (
                <div className="w-full h-full flex items-center justify-center font-bold text-gray-400">CNN 서버 연결 중...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={fgiData} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorFgi" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.2}/><stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <ReferenceLine y={25} stroke="#fca5a5" strokeDasharray="3 3" opacity={0.5} />
                    <ReferenceLine y={75} stroke="#86efac" strokeDasharray="3 3" opacity={0.5} />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} dy={10} minTickGap={30} />
                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} />
                    <Tooltip content={<CustomTooltip prefix="점" />} />
                    <Area type="monotone" dataKey="index" stroke="#f97316" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFgi)" activeDot={{ r: 6, fill: '#f97316', stroke: '#fff', strokeWidth: 2 }}/>
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* === 우측 설정 & 목표치 사이드바 === */}
        <div className="w-full lg:w-80 flex flex-col gap-6">
            
            {/* 현재가 미니 배지 (우측으로 이동) */}
            <div className="flex flex-col items-center justify-center gap-1 bg-gray-900 text-white p-4 rounded-xl shadow-md border border-gray-700">
                <span className="text-xs font-bold opacity-60 uppercase tracking-widest">{portfolio.ticker} 실시간</span>
                <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                    <span className="font-black text-2xl text-green-300 tracking-tight">{priceLoading ? '...' : currentPrice ? `$${currentPrice.toFixed(2)}` : 'FAIL'}</span>
                </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border sticky top-6">
                <h3 className="font-bold text-gray-800 mb-6 border-b pb-2">설정 & 목표치</h3>
                <ul className="space-y-4 text-sm font-semibold text-gray-600">
                    <li className="flex justify-between"><span>분할 일수</span><span className="text-black font-extrabold">{d} Days</span></li>
                    <li className="flex justify-between"><span>1회 투자금</span><span className="text-black font-extrabold">{dailyAmount > 0 ? dailyAmount.toFixed(2) : 0} USD</span></li>
                    <li className="flex justify-between"><span>목표 수익률</span><span className="text-blue-600 font-extrabold">{targetYield}</span></li>
                </ul>
            </div>
        </div>
      </div>

      {/* === 직접 입력 모달 (Popup) === */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
            <div className="bg-white w-full max-w-md rounded-2xl p-8 shadow-2xl relative">
                <h2 className="text-2xl font-extrabold mb-1">거래 내역 입력</h2>
                <p className="text-sm text-gray-500 mb-6 font-semibold">[{portfolio.ticker}] 종목의 새로운 매수/매도 거래를 기록합니다.</p>
                <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
                    <button onClick={() => { setTradeType('BUY'); setTChangeValue(1); }} className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${tradeType === 'BUY' ? 'bg-red-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-200'}`}>매수</button>
                    <button onClick={() => { setTradeType('SELL'); setTChangeValue(0.75); }} className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${tradeType === 'SELL' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-200'}`}>매도</button>
                </div>
                <div className="space-y-5">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 mb-2">거래 날짜</label>
                        <input type="date" value={tradeDate} onChange={(e) => setTradeDate(e.target.value)} className="w-full p-3 border rounded-xl outline-none font-semibold text-gray-700" />
                    </div>
                    <div className="flex gap-4">
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 mb-2">체결 단가 (USD)</label>
                            <input type="number" step="0.01" value={tradePrice} onChange={(e) => setTradePrice(e.target.value)} placeholder="0.00" className="w-full p-3 border rounded-xl outline-none font-bold text-gray-800 text-right" />
                        </div>
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 mb-2">체결 수량 (주)</label>
                            <input type="number" value={tradeQty} onChange={(e) => setTradeQty(e.target.value)} placeholder="0" className="w-full p-3 border rounded-xl outline-none font-bold text-gray-800 text-right" />
                        </div>
                    </div>
                    <div className={`p-5 rounded-xl border ${tradeType === 'BUY' ? 'bg-orange-50/50 border-orange-100' : 'bg-blue-50/50 border-blue-100'}`}>
                        <label className="block text-sm font-bold mb-3">{tradeType === 'BUY' ? 'T 증가값' : 'T 배수'}</label>
                        {tradeType === 'BUY' ? (
                            <>
                                <p className="text-xs text-gray-600 mb-4 font-semibold leading-relaxed"><span className="text-orange-500">①</span> 1회 매수액 체결 → <span className="font-bold">+1</span><br/><span className="text-orange-500">②</span> 절반 체결 → <span className="font-bold">+0.5</span><br/><span className="text-orange-500">③</span> 폭락장 대비 추가 매수(단독) → <span className="font-bold">0</span></p>
                                <div className="flex gap-2">
                                    {[1, 0.5, 0].map(val => (
                                        <button key={val} onClick={() => setTChangeValue(val)} className={`flex-1 py-2 border rounded-lg font-bold text-sm transition ${tChangeValue === val ? 'bg-orange-100 border-orange-300 text-orange-700' : 'bg-white text-gray-500 hover:bg-gray-50'}`}>{val === 0 ? '0' : `+${val}`}</button>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <>
                                <p className="text-xs text-gray-600 mb-4 font-semibold leading-relaxed"><span className="text-blue-500">①</span> 별지점 쿼터 매도 → <span className="font-bold">×0.75</span><br/><span className="text-blue-500">②</span> 목표가 전량 매도 → <span className="font-bold">×0.25</span> (잔여 물량 처분)</p>
                                <div className="flex gap-2">
                                    {[0.75, 0.25].map(val => (
                                        <button key={val} onClick={() => setTChangeValue(val)} className={`flex-1 py-2 border rounded-lg font-bold text-sm transition ${tChangeValue === val ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}>×{val} {val === 0.75 ? '별지점' : '목표가'}</button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>
                <div className="mt-8 flex flex-col gap-3">
                    <button onClick={handleTradeSubmit} className="w-full py-4 bg-black text-white font-extrabold rounded-xl hover:bg-gray-800 transition">저장하기</button>
                    <button onClick={() => setIsModalOpen(false)} className="w-full py-4 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50 transition">취소</button>
                </div>
            </div>
        </div>
      )}

      {/* === 포트폴리오 이름 수정 모달 === */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
            <div className="bg-white w-full max-w-md rounded-2xl p-8 shadow-2xl relative">
                <h2 className="text-2xl font-extrabold mb-1">포트폴리오 수정</h2>
                <p className="text-sm text-gray-500 mb-6 font-semibold">[{portfolio.ticker}] 포트폴리오의 별명을 변경합니다.</p>
                
                <div className="mb-8">
                    <label className="block text-xs font-bold text-gray-500 mb-2">별명 (이름)</label>
                    <input 
                        type="text" 
                        value={editName} 
                        onChange={(e) => setEditName(e.target.value)} 
                        placeholder="예: 삼성전자(대출)" 
                        className="w-full p-4 border rounded-xl outline-none font-bold text-gray-800" 
                    />
                </div>

                <div className="flex flex-col gap-3">
                    <button onClick={handleEditSave} className="w-full py-4 bg-black text-white font-extrabold rounded-xl hover:bg-gray-800 transition">수정 완료</button>
                    <button onClick={() => setIsEditModalOpen(false)} className="w-full py-4 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50 transition">취소</button>
                </div>
            </div>
        </div>
      )}
      
      {/* === 포트폴리오 사이클 종료 (전량 매도) 모달 === */}
      {isCycleEndModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-start justify-center z-[70] p-4 overflow-y-auto">
            <div className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl overflow-hidden my-8">
                
                <div className="w-full bg-gray-200 flex justify-center">
                    <img src="/images/goodbye.png" alt="안녕히 계세요 여러분" className="w-full h-auto block" />
                </div>

                <div className="p-8 border-t">
                    <div className="text-center mb-8 mt-4">
                        <h2 className="text-3xl font-extrabold mb-2">{portfolio.ticker}</h2>
                        <p className={`text-4xl font-black mb-2 ${totalProfit >= 0 ? 'text-red-500' : 'text-blue-500'}`}>
                            {totalProfit >= 0 ? '+' : ''}${totalProfit.toFixed(3)}
                        </p>
                        <p className={`text-lg font-bold ${operatingYield >= 0 ? 'text-red-500' : 'text-blue-500'}`}>
                            {operatingYield >= 0 ? '+' : ''}{operatingYield.toFixed(2)}%
                        </p>
                    </div>

                    <div className="flex gap-4 mb-6">
                        <div className="flex-1 border rounded-2xl p-4 text-center">
                            <p className="text-lg font-extrabold">${usedSeed.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                            <p className="text-xs font-semibold text-gray-500 mt-1">매입 금액</p>
                        </div>
                        <div className="flex-1 border rounded-2xl p-4 text-center">
                            <p className="text-lg font-extrabold">${totalSellAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                            <p className="text-xs font-semibold text-gray-500 mt-1">매도 금액</p>
                        </div>
                    </div>

                    <div className="text-center text-sm font-semibold text-gray-600 mb-8 space-y-2 border-b pb-8">
                        <p>진행 회차 <span className="font-extrabold text-black ml-2">{progressPercent.toFixed(1)}%</span></p>
                        <p className="text-gray-400">{periodString}</p>
                    </div>

                    <div className="mb-8">
                        <div className="flex items-center gap-2 mb-6">
                            <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                            <h3 className="font-extrabold text-gray-800">운용 요약</h3>
                        </div>
                        
                        <div className="bg-gray-50 rounded-2xl p-6 space-y-4 text-sm font-semibold text-gray-600">
                            <div className="flex justify-between items-center border-b pb-4 mb-4">
                                <span>총 수익금</span>
                                <span className={`text-xl font-black ${totalProfit >= 0 ? 'text-red-500' : 'text-blue-500'}`}>
                                    {totalProfit >= 0 ? '+' : ''}{totalProfit.toFixed(3)} USD
                                </span>
                            </div>
                            
                            <div className="flex justify-between items-center border-b pb-4 mb-4">
                                <span>운용 수익률</span>
                                <span className={`text-xl font-black ${operatingYield >= 0 ? 'text-red-500' : 'text-blue-500'}`}>
                                    {operatingYield >= 0 ? '+' : ''}{operatingYield.toFixed(2)}%
                                </span>
                            </div>
                            
                            <div className="flex justify-between items-center border-b pb-4 mb-4">
                                <span>시드 대비 수익률</span>
                                <span className={`text-xl font-black ${seedYield >= 0 ? 'text-red-500' : 'text-blue-500'}`}>
                                    {seedYield >= 0 ? '+' : ''}{seedYield.toFixed(2)}%
                                </span>
                            </div>

                            <div className="flex justify-between">
                                <span>설정 시드</span>
                                <span className="text-black font-extrabold">{totalSeed.toLocaleString()} USD</span>
                            </div>
                            <div className="flex justify-between">
                                <span>총 매수 금액</span>
                                <span className="text-black font-extrabold">{usedSeed.toLocaleString(undefined, {minimumFractionDigits: 3, maximumFractionDigits: 3})} USD</span>
                            </div>
                            <div className="flex justify-between">
                                <span>총 매도 금액</span>
                                <span className="text-black font-extrabold">{totalSellAmount.toLocaleString(undefined, {minimumFractionDigits: 3, maximumFractionDigits: 3})} USD</span>
                            </div>
                            <div className="flex justify-between pt-2 mt-2 border-t border-gray-200 border-dashed">
                                <span>목표 수익률</span>
                                <span className="text-black font-extrabold">{targetYield}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>분할 일수</span>
                                <span className="text-black font-extrabold">{d}일</span>
                            </div>
                        </div>
                    </div>

                    <div className="text-center">
                        <p className="text-gray-500 text-sm font-semibold mb-6">
                            포트폴리오를 종료합니다.<br/>
                            새로운 사이클을 시작해 보세요.
                        </p>
                        <div className="flex gap-3">
                            <button 
                                onClick={() => router.push('/')}
                                className="flex-1 py-4 bg-black text-white font-extrabold text-lg rounded-xl hover:bg-gray-800 transition"
                            >
                                확인
                            </button>
                            <button 
                                onClick={handleDeletePortfolio}
                                className="flex-1 py-4 bg-red-50 text-red-600 border border-red-200 font-extrabold text-lg rounded-xl hover:bg-red-100 transition"
                            >
                                삭제 및 새로시작
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
      )}

    </div>
  );
}

export default function PortfolioDetail() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center font-bold text-gray-500">페이지 준비 중...</div>}>
      <PortfolioContent />
    </Suspense>
  );
}
