'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

// Supabase 클라이언트 초기화
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [portfolios, setPortfolios] = useState([]);
  
  // 폼(Form) 입력 상태 관리
  const [name, setName] = useState('');
  const [ticker, setTicker] = useState('TQQQ');
  const [seed, setSeed] = useState('');
  const [division, setDivision] = useState(40);

  // 1. 로그인 상태 확인 및 데이터 불러오기
  useEffect(() => {
    const getUserAndData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const currentUser = session?.user ?? null;
      setUser(currentUser);

      // 로그인된 유저가 있으면 포트폴리오 목록 가져오기
      if (currentUser) {
        fetchPortfolios(currentUser.id);
      }
    };
    getUserAndData();

    // 로그인 상태 변화 감지
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) fetchPortfolios(currentUser.id);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. 포트폴리오 목록 불러오기 함수 (Select)
  const fetchPortfolios = async (userId) => {
    const { data, error } = await supabase
      .from('portfolios')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }); // 최신순 정렬

    if (error) {
      console.error('포트폴리오 불러오기 에러:', error.message);
    } else {
      setPortfolios(data);
    }
  };

  // 3. 새 포트폴리오 생성 함수 (Insert)
  const handleCreatePortfolio = async (e) => {
    e.preventDefault(); // 폼 제출 시 새로고침 방지
    
    if (!name || !seed) {
      alert('계좌 이름과 투자 시드를 모두 입력해주세요!');
      return;
    }

    const { error } = await supabase
      .from('portfolios')
      .insert([
        {
          user_id: user.id,
          name: name,
          ticker: ticker,
          total_seed: Number(seed),
          division_count: Number(division),
          target_yield: 10, // 무한매수법 기본 목표 수익률 10%
          fee_rate: 0.07,   // 기본 수수료 0.07%
        }
      ]);

    if (error) {
      alert('생성 중 오류가 발생했습니다: ' + error.message);
    } else {
      alert('포트폴리오가 성공적으로 생성되었습니다!');
      // 폼 초기화
      setName('');
      setSeed('');
      // 새 목록 다시 불러오기
      fetchPortfolios(user.id);
    }
  };

  // 로그인 & 로그아웃 함수
  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  };
  const signOut = async () => {
    await supabase.auth.signOut();
    setPortfolios([]); // 로그아웃 시 목록 비우기
  };

  // --- UI 화면 렌더링 ---
  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
        <div className="p-8 bg-white rounded-xl shadow-lg text-center border">
          <h1 className="text-3xl font-extrabold mb-2">AI프로젝트 과제</h1>
          <p className="text-gray-500 mb-8">무한매수법 V4.0 자동 계산기</p>
          <button onClick={signInWithGoogle} className="px-6 py-3 bg-black text-white font-bold rounded-lg hover:bg-gray-800 transition w-full">
            Google 계정으로 시작하기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-12">
      {/* 상단 헤더 */}
      <div className="flex justify-between items-center max-w-4xl mx-auto mb-10 bg-white p-4 rounded-xl shadow-sm border">
        <h1 className="text-xl font-bold">무한매수법 대시보드</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">{user.email}님</span>
          <button onClick={signOut} className="px-4 py-2 bg-gray-100 text-gray-700 text-sm font-semibold rounded-lg hover:bg-gray-200">
            로그아웃
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* 좌측: 포트폴리오 생성 폼 */}
        <div className="md:col-span-1 bg-white p-6 rounded-xl shadow-sm border h-fit">
          <h2 className="text-lg font-bold mb-4">새 계좌 만들기</h2>
          <form onSubmit={handleCreatePortfolio} className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">계좌 이름</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: SOXL 1호기" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">투자 종목</label>
              <select value={ticker} onChange={(e) => setTicker(e.target.value)} className="w-full p-2 border rounded-lg outline-none">
                <option value="TQQQ">TQQQ</option>
                <option value="SOXL">SOXL</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">총 시드 (USD)</label>
              <input type="number" value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="예: 20000" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">분할 일수</label>
              <select value={division} onChange={(e) => setDivision(e.target.value)} className="w-full p-2 border rounded-lg outline-none">
                <option value="40">40분할 (안전형)</option>
                <option value="30">30분할 (표준형)</option>
                <option value="20">20분할 (공격형)</option>
              </select>
            </div>

            <button type="submit" className="mt-4 w-full py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition">
              생성하기
            </button>
          </form>
        </div>

        {/* 우측: 내 포트폴리오 목록 */}
        <div className="md:col-span-2">
          <h2 className="text-xl font-bold mb-4">진행 중인 무한매수법</h2>
          {portfolios.length === 0 ? (
            <div className="bg-white p-10 rounded-xl shadow-sm border text-center text-gray-500">
              아직 생성된 계좌가 없습니다.<br/>왼쪽에서 첫 번째 포트폴리오를 만들어보세요!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {portfolios.map((pf) => (
                <div key={pf.id} onClick={() => router.push(`/portfolio/${pf.id}`)} className="bg-white p-5 rounded-xl shadow-sm border flex justify-between items-center hover:shadow-md transition cursor-pointer">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-md">{pf.ticker}</span>
                      <h3 className="font-bold text-lg">{pf.name}</h3>
                    </div>
                    <p className="text-sm text-gray-500">
                      총 시드: ${pf.total_seed.toLocaleString()} | {pf.division_count}분할
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 mb-1">현재 진행 회차</p>
                    <p className="text-xl font-extrabold text-blue-600">T = {pf.current_t}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}