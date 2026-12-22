import React from 'react';
import { Award, CheckCircle2, FileSpreadsheet, Users } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  errorText: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onSignIn, signingIn, errorText }) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <Award className="w-5 h-5 text-[#B4842B]" />
            <span className="font-display text-lg font-bold tracking-tight text-[#1E3A5F]">
              เกณฑ์ทอง
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <a href="#workflow" className="hover:text-[#1E3A5F] transition-colors whitespace-nowrap shrink-0">
              แนวทางการใช้งาน
            </a>
            <a href="#standards" className="hover:text-[#1E3A5F] transition-colors whitespace-nowrap shrink-0">
              มาตรฐานเกณฑ์รางวัล
            </a>
          </nav>
          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {signingIn ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7">
            <p className="text-sm font-medium text-[#B4842B]">
              ระบบบริหารจัดการคะแนนการแข่งขันทักษะวิชาการ · ศิลปหัตถกรรมนักเรียน
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0F172A] leading-[1.22] [text-wrap:balance]">
              กรอกคะแนนแยกตามกรรมการ สรุปผลเฉลี่ยและอันดับอัตโนมัติแบบเรียลไทม์
            </h1>
            <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-2xl">
              ออกแบบมาเพื่อคณะกรรมการตัดสินและครูผู้ประสานงานในสถานศึกษาไทย
              รองรับการปรับแต่งเกณฑ์การตัดสินตามหลักสูตรแกนกลางและการเรียนรู้เชิงรุก (Active Learning)
              ทำงานร่วมกันได้พร้อมกันหลายอุปกรณ์ และส่งออกรายงานผลเป็นไฟล์ Excel ได้ทันที
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => void onSignIn()}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-3 px-6 py-3 text-base font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#FFFFFF"
                    d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.72 4.35-5.27 4.35-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.01.77 3.7 1.43l2.52-2.44C16.78 4.1 14.68 3.2 12.17 3.2 7.03 3.2 2.86 7.37 2.86 12.5s4.17 9.3 9.31 9.3c5.38 0 8.95-3.78 8.95-9.1 0-.61-.07-1.08-.17-1.6z"
                  />
                </svg>
                <span>{signingIn ? 'กำลังตรวจสอบสิทธิ์...' : 'เริ่มต้นใช้งานด้วยบัญชี Google'}</span>
              </button>
              <span className="text-sm text-slate-500">
                ไม่ต้องสร้างรหัสผ่านใหม่ · กรรมการเข้าร่วมได้ด้วยรหัสห้อง 6 หลัก
              </span>
            </div>

            {errorText && (
              <div
                role="alert"
                className="mt-5 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
              >
                {errorText}
              </div>
            )}

            <div
              id="standards"
              className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-6"
            >
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#8D651D]">
                  80–100%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเหรียญทอง</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-slate-700">
                  70–79.99%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเหรียญเงิน</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#9A3412]">
                  60–69.99%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเหรียญทองแดง</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-lg font-semibold text-slate-500">
                  ต่ำกว่า 60%
                </div>
                <div className="mt-1 text-sm text-slate-600">ระดับเข้าร่วม</div>
              </div>
            </div>
          </div>

          <div id="workflow" className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-7">
            <h2 className="font-display text-base font-semibold text-[#1E3A5F]">
              ขั้นตอนการทำงานในวันแข่งขัน
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              เชื่อมต่อข้อมูลตรงกันทุกเครื่องแบบเรียลไทม์ ป้องกันคะแนนตกหล่นหรือเขียนทับกัน
            </p>

            <ol className="mt-6 space-y-6 divide-y divide-slate-100">
              <li className="flex items-start gap-3.5">
                <Users className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    01. สร้างรายการและแชร์รหัสห้อง 6 หลัก
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    ผู้ประสานงานกำหนดเกณฑ์การตัดสิน คะแนนเต็ม และรายชื่อทีม
                    หรือเลือกใช้แม่แบบมาตรฐานศิลปหัตถกรรมนักเรียนได้ทันที
                  </p>
                </div>
              </li>
              <li className="pt-5 flex items-start gap-3.5">
                <CheckCircle2 className="w-5 h-5 text-[#B4842B] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    02. กรรมการกรอกคะแนนแยกอิสระพร้อมกัน
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    กรรมการแต่ละท่านกรอกคะแนนตามเกณฑ์และข้อเสนอแนะบนแท็บเล็ตหรือโน้ตบุ๊กส่วนตัว
                    ระบบบันทึกอัตโนมัติและคำนวณค่าเฉลี่ยทันที
                  </p>
                </div>
              </li>
              <li className="pt-5 flex items-start gap-3.5">
                <FileSpreadsheet className="w-5 h-5 text-[#15803D] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    03. แสดงตารางอันดับและส่งออกไฟล์ Excel
                  </h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    เปิดโหมดขึ้นจอประกาศผลได้ทันที และดาวน์โหลดรายงานไฟล์ .xlsx
                    ครบทั้งตารางสรุปผล คะแนนรายกรรมการ และช่องลงนามรับรอง
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
};
