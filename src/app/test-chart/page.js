'use client';
import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, ReferenceLine, Tooltip } from 'recharts';
import { ChevronDown } from 'lucide-react';

// === 마우스 호버 시 보여줄 커스텀 툴팁 디자인 ===
const CustomTooltip = ({ active, payload, label, prefix = '$' }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border rounded-xl shadow-lg">
        <p className="text-gray-500 text-xs font-bold mb-1">{label}</p>
        <p className="text-indigo-600 font-extrabold text-lg">
          {prefix === '$' ? `$${payload[0].value.toFixed(2)}` : `${payload[0].value}점`}
        </p>
      </div>
    );
  }
  return null;
};

export default function SubProjectDashboard() {
  // TQQQ 상태
  const [chartPeriod, setChartPeriod] = useState('1년');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [tqqqData, setTqqqData] = useState([]);
  const [tqqqLoading, setTqqqLoading] = useState(true);
  const [stats, setStats] = useState({ low: 0, high: 0, current: 0, diffRate: 0 });

  // FGI(공포탐욕지수) 상태
  const [fgiData, setFgiData] = useState([]);
  const [fgiCurrent, setFgiCurrent] = useState({ score: 0, text: '로딩중' });
  const [fgiLoading, setFgiLoading] = useState(true);

  const myAvgPrice = 67.98;

  // 1. TQQQ 데이터 불러오기 (이전과 동일)
  const fetchTqqqData = async (period) => {
    setTqqqLoading(true);
    try {
      const res = await fetch(`/api/tqqq-history?period=${period}`);
      const json = await res.json();
      
      if (json.data && json.data.length > 0) {
        setTqqqData(json.data);
        const prices = json.data.map(d => d.price);
        const current = prices[prices.length - 1];
        const firstPrice = prices[0];
        setStats({
          low: Math.min(...prices),
          high: Math.max(...prices),
          current: current,
          diffRate: ((current - firstPrice) / firstPrice) * 100
        });
      }
    } catch (err) { console.error(err); }
    setTqqqLoading(false);
  };

  // 2. FGI 데이터 불러오기 (추가됨)
  const fetchFgiData = async () => {
    setFgiLoading(true);
    try {
      const res = await fetch('/api/fgi-history');
      const json = await res.json();
      
      if (json.success) {
        setFgiData(json.history);
        
        // 영어 상태를 한글로 변환
        const ratingText = json.current.rating;
        let koreanRating = '중립';
        if (ratingText === 'extreme fear') koreanRating = '극단적 공포';
        else if (ratingText === 'fear') koreanRating = '공포';
        else if (ratingText === 'greed') koreanRating = '탐욕';
        else if (ratingText === 'extreme greed') koreanRating = '극단적 탐욕';

        setFgiCurrent({ score: json.current.score, text: koreanRating });
      }
    } catch (err) { console.error(err); }
    setFgiLoading(false);
  };

  useEffect(() => {
    fetchTqqqData(chartPeriod);
  }, [chartPeriod]);

  useEffect(() => {
    fetchFgiData(); // 페이지 렌더링 시 1번 호출
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 p-8 flex flex-col items-center gap-8 font-sans">
      
      {/* 1. TQQQ 종가 추이 카드 */}
      <div className="w-full max-w-4xl bg-white rounded-3xl p-8 shadow-sm border">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-extrabold text-gray-900">TQQQ 종가 추이</h2>
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <button onClick={() => setDropdownOpen(!dropdownOpen)} className="flex items-center gap-2 bg-purple-50 text-gray-700 px-4 py-2 rounded-xl font-bold hover:bg-purple-100 transition">
                {chartPeriod} <ChevronDown size={16} />
              </button>
              {dropdownOpen && (
                <div className="absolute right-0 top-12 w-32 bg-white border rounded-xl shadow-lg z-10 overflow-hidden">
                  <div className="max-h-64 overflow-y-auto">
                    {Array.from({length: 11}, (_, i) => i + 1).map(m => (
                      <button key={`${m}달`} onClick={() => {setChartPeriod(`${m}달`); setDropdownOpen(false);}} className="block w-full text-left px-4 py-2 hover:bg-gray-50 text-sm font-semibold text-gray-700">{m}달</button>
                    ))}
                    {Array.from({length: 10}, (_, i) => i + 1).map(y => (
                      <button key={`${y}년`} onClick={() => {setChartPeriod(`${y}년`); setDropdownOpen(false);}} className="block w-full text-left px-4 py-2 hover:bg-gray-50 text-sm font-semibold text-gray-700">{y}년</button>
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
          {tqqqLoading ? (
            <div className="w-full h-full flex items-center justify-center font-bold text-gray-400">데이터를 불러오는 중...</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tqqqData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} dy={10} minTickGap={30} />
                <YAxis domain={['dataMin - 2', 'dataMax + 2']} axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} tickFormatter={(value) => `$${value.toFixed(0)}`} />
                <Tooltip content={<CustomTooltip prefix="$" />} />
                <ReferenceLine y={myAvgPrice} stroke="#d97706" strokeDasharray="5 5" label={{ position: 'right', value: `실효평단 $${myAvgPrice}`, fill: '#d97706', fontSize: 11, fontWeight: 'bold' }} />
                <Area type="monotone" dataKey="price" stroke="#ef4444" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPrice)" activeDot={{ r: 6, fill: '#ef4444', stroke: '#fff', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>


      {/* 2. 공포 & 탐욕 지수 카드 */}
      <div className="w-full max-w-4xl bg-white rounded-3xl p-8 shadow-sm border relative overflow-hidden">
        <div className="flex justify-between items-end mb-6 relative z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-600 mb-4">공포 & 탐욕 지수</h2>
            <div className="flex items-baseline gap-4">
              <span className="text-6xl font-black text-orange-500 tracking-tighter">
                {fgiCurrent.score}
              </span>
              <span className="text-xl font-extrabold text-orange-500">{fgiCurrent.text}</span>
            </div>
          </div>
          <span className="text-gray-300 font-bold tracking-widest text-sm">CNN</span>
        </div>

        <div className="w-full h-4 rounded-full flex gap-1 mb-2 relative z-10 bg-gray-100">
          {/* 동적 게이지 바: 현재 점수(%)만큼 넓이를 차지합니다 */}
          <div className="h-full bg-gradient-to-r from-red-500 via-orange-400 to-green-500 rounded-full transition-all duration-1000" style={{width: `${fgiCurrent.score}%`}}></div>
        </div>
        
        <div className="flex justify-between text-xs font-bold text-gray-400 mb-10 relative z-10 px-2">
          <span>극단적 공포</span>
          <span>공포</span>
          <span>중립</span>
          <span>탐욕</span>
          <span>극단적 탐욕</span>
        </div>

        <div className="h-48 w-full relative z-10">
          {fgiLoading ? (
            <div className="w-full h-full flex items-center justify-center font-bold text-gray-400">CNN 서버 연결 중...</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={fgiData} margin={{ top: 10, right: 0, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorFgi" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <ReferenceLine y={25} stroke="#fca5a5" strokeDasharray="3 3" opacity={0.5} />
                <ReferenceLine y={75} stroke="#86efac" strokeDasharray="3 3" opacity={0.5} />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} dy={10} minTickGap={30} />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} />
                
                {/* 툴팁 추가 (단위는 점) */}
                <Tooltip content={<CustomTooltip prefix="점" />} />
                
                <Area type="monotone" dataKey="index" stroke="#f97316" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFgi)" activeDot={{ r: 6, fill: '#f97316', stroke: '#fff', strokeWidth: 2 }}/>
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

    </div>
  );
}