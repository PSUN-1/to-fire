'use client';

import { createClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

// Supabase 클라이언트 초기화
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function Home() {
  console.log("URL확인:", process.env.NEXT_PUBLIC_SUPABASE_URL); // 임시 추가
  console.log("KEY확인:", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY); // 임시 추가
  const [user, setUser] = useState(null);

  // 현재 로그인한 유저 세션 확인
  useEffect(() => {
    const getUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
    };
    getUser();

    // 로그인 상태 변화 감지
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 구글 로그인 실행 함수
  const signInWithGoogle = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin, // 로그인 후 원래 화면으로 복귀
      },
    });
  };

  // 로그아웃 실행 함수
  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100">
      <div className="p-8 bg-white rounded shadow-md text-center">
        <h1 className="text-2xl font-bold mb-6">사용자 구글 로그인 테스트</h1>
        
        {user ? (
          <div>
            <p className="mb-4 text-green-600 font-semibold">로그인 성공!</p>
            <p className="mb-4">환영합니다, {user.email}님</p>
            <button 
              onClick={signOut}
              className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
            >
              로그아웃
            </button>
          </div>
        ) : (
          <button 
            onClick={signInWithGoogle}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Google계정으로 로그인
          </button>
        )}
      </div>
    </div>
  );
}
