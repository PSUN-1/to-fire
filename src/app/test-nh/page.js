'use client';
import { useState } from 'react';

export default function TestNHPage() {
  const [log, setLog] = useState("대기 중...");
  const [price, setPrice] = useState(null);

  const testApi = async () => {
    setLog("나무증권 서버에 요청 중...");
    setPrice(null);
    try {
      // 우리가 만든 테스트용 백엔드(GET) 호출
      const res = await fetch('/api/test-nh');
      const data = await res.json();

      if (!res.ok) {
        setLog(`❌ 에러 발생:\n${JSON.stringify(data, null, 2)}`);
        return;
      }

      if (data.priceData?.Output_0?.trdprc) {
        setPrice(data.priceData.Output_0.trdprc);
        setLog(`✅ 통신 완벽 성공!\n\n[나무증권 전체 응답 데이터]\n${JSON.stringify(data, null, 2)}`);
      } else {
        setLog(`⚠️ 통신은 성공했으나 가격 데이터가 없습니다:\n${JSON.stringify(data, null, 2)}`);
      }
    } catch (err) {
      setLog(`❌ 프론트엔드 통신 에러:\n${err.message}`);
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 p-10 flex flex-col items-center">
      <div className="w-full max-w-2xl bg-white p-8 rounded-xl shadow-lg border">
        <h1 className="text-2xl font-extrabold mb-4">🔍 SOXL 현재가 API 테스트</h1>
        
        <div className="mb-6">
          <button 
            onClick={testApi} 
            className="w-full py-4 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition text-lg"
          >
            🚀 SOXL 현재가 조회 시작
          </button>
        </div>

        {/* 현재가 크게 표시 */}
        <div className="mb-6 p-6 bg-blue-50 rounded-lg text-center border border-blue-200">
          <p className="text-gray-500 font-bold mb-2">SOXL 실시간 현재가</p>
          <p className="text-5xl font-black text-blue-700">
            {price ? `$${price}` : "???"}
          </p>
        </div>

        {/* 에러 및 통신 로그 표시 */}
        <div>
          <p className="font-bold text-gray-700 mb-2">통신 로그 (에러 원인 분석용)</p>
          <pre className="w-full h-80 bg-gray-900 text-green-400 p-4 rounded-lg overflow-auto text-sm whitespace-pre-wrap">
            {log}
          </pre>
        </div>
      </div>
    </div>
  );
}