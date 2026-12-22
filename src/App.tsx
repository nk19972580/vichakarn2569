import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  Menu,
  Plus,
  SlidersHorizontal,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  buildLeaderboard,
  Competition,
  Contestant,
  Criterion,
  JudgeMember,
  ScoreSheet,
} from './types/competition';
import { exportCompetitionToExcel } from './utils/exportExcel';
import { AuthGate } from './components/AuthGate';
import { CompetitionLobbyModal } from './components/CompetitionLobbyModal';
import { LeaderboardView } from './components/LeaderboardView';
import { JudgeScoringView } from './components/JudgeScoringView';
import { RubricSetupView } from './components/RubricSetupView';
import { JudgesRoomView } from './components/JudgesRoomView';

type ActiveView = 'leaderboard' | 'scoring' | 'setup' | 'judges';

const VIEW_LABELS: Record<ActiveView, string> = {
  leaderboard: 'สรุปผลคะแนนรวม',
  scoring: 'กรอกคะแนนกรรมการ',
  setup: 'เกณฑ์และผู้เข้าแข่งขัน',
  judges: 'คณะกรรมการและรหัสห้อง',
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Real-time Firestore state
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [loadingComps, setLoadingComps] = useState(false);
  const [activeCompId, setActiveCompId] = useState<string>('');

  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [contestants, setContestants] = useState<Contestant[]>([]);
  const [judges, setJudges] = useState<JudgeMember[]>([]);
  const [scoreSheets, setScoreSheets] = useState<ScoreSheet[]>([]);
  const [loadingRoom, setLoadingRoom] = useState(false);

  // Navigation & UI state
  const [activeView, setActiveView] = useState<ActiveView>('leaderboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lobbyModal, setLobbyModal] = useState<{ open: boolean; mode: 'create' | 'join' }>({
    open: false,
    mode: 'create',
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // 2. Subscribe to competitions where user is a member
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setCompetitions([]);
      setActiveCompId('');
      return;
    }

    setLoadingComps(true);
    const compsQuery = query(
      collection(db, 'competitions'),
      where('memberIds', 'array-contains', uid),
      limit(30),
    );

    const unsubscribe = onSnapshot(
      compsQuery,
      (snapshot) => {
        const list: Competition[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            category: String(d.category ?? ''),
            description: String(d.description ?? ''),
            joinCode: String(d.joinCode ?? ''),
            status: d.status === 'completed' ? 'completed' : 'active',
            ownerId: String(d.ownerId ?? ''),
            ownerName: String(d.ownerName ?? ''),
            memberIds: Array.isArray(d.memberIds) ? d.memberIds.map(String) : [],
            createdAt: d.createdAt ?? null,
            updatedAt: d.updatedAt ?? null,
          };
        });

        list.sort((a, b) => {
          const aSec = a.createdAt?.seconds ?? 0;
          const bSec = b.createdAt?.seconds ?? 0;
          return bSec - aSec;
        });

        setCompetitions(list);
        setLoadingComps(false);

        setActiveCompId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          return list[0]?.id ?? '';
        });
      },
      (error) => {
        setLoadingComps(false);
        handleFirestoreError(error, OperationType.LIST, 'competitions');
      },
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 3. Subscribe to active competition subcollections in real time
  useEffect(() => {
    if (!authReady || !uid || !activeCompId) {
      setCriteria([]);
      setContestants([]);
      setJudges([]);
      setScoreSheets([]);
      return;
    }

    setLoadingRoom(true);
    let pendingInitial = 4;
    const markLoaded = () => {
      pendingInitial = Math.max(0, pendingInitial - 1);
      if (pendingInitial === 0) setLoadingRoom(false);
    };

    const critPath = `competitions/${activeCompId}/criteria`;
    const unsubCriteria = onSnapshot(
      query(collection(db, critPath), orderBy('order', 'asc'), limit(50)),
      (snap) => {
        setCriteria(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              name: String(d.name ?? ''),
              description: String(d.description ?? ''),
              maxScore: Number(d.maxScore ?? 0),
              order: Number(d.order ?? 0),
              createdBy: String(d.createdBy ?? ''),
              createdAt: d.createdAt ?? null,
              updatedAt: d.updatedAt ?? null,
            };
          }),
        );
        markLoaded();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, critPath),
    );

    const contPath = `competitions/${activeCompId}/contestants`;
    const unsubContestants = onSnapshot(
      query(collection(db, contPath), orderBy('order', 'asc'), limit(200)),
      (snap) => {
        setContestants(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              code: String(d.code ?? ''),
              name: String(d.name ?? ''),
              school: String(d.school ?? ''),
              gradeLevel: String(d.gradeLevel ?? ''),
              order: Number(d.order ?? 0),
              createdBy: String(d.createdBy ?? ''),
              createdAt: d.createdAt ?? null,
              updatedAt: d.updatedAt ?? null,
            };
          }),
        );
        markLoaded();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, contPath),
    );

    const judgesPath = `competitions/${activeCompId}/judges`;
    const unsubJudges = onSnapshot(
      query(collection(db, judgesPath), limit(50)),
      (snap) => {
        const items: JudgeMember[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: docSnap.id,
            displayName: String(d.displayName ?? 'กรรมการตัดสิน'),
            role: d.role === 'owner' ? 'owner' : 'judge',
            title: String(d.title ?? ''),
            joinCode: String(d.joinCode ?? ''),
            joinedAt: d.joinedAt ?? null,
          };
        });
        items.sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.displayName.localeCompare(b.displayName, 'th')));
        setJudges(items);
        markLoaded();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, judgesPath),
    );

    const scoresPath = `competitions/${activeCompId}/scores`;
    const unsubScores = onSnapshot(
      query(collection(db, scoresPath), limit(1000)),
      (snap) => {
        setScoreSheets(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            const rawMap =
              d.criteriaScores && typeof d.criteriaScores === 'object'
                ? (d.criteriaScores as Record<string, unknown>)
                : {};
            const numericScores: Record<string, number> = {};
            Object.entries(rawMap).forEach(([k, v]) => {
              if (typeof v === 'number' && Number.isFinite(v)) {
                numericScores[k] = v;
              }
            });
            return {
              id: docSnap.id,
              contestantId: String(d.contestantId ?? ''),
              judgeUid: String(d.judgeUid ?? ''),
              judgeName: String(d.judgeName ?? 'กรรมการ'),
              criteriaScores: numericScores,
              totalScore: Number(d.totalScore ?? 0),
              comment: String(d.comment ?? ''),
              status: d.status === 'submitted' ? 'submitted' : 'draft',
              createdAt: d.createdAt ?? null,
              updatedAt: d.updatedAt ?? null,
            };
          }),
        );
        markLoaded();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, scoresPath),
    );

    return () => {
      unsubCriteria();
      unsubContestants();
      unsubJudges();
      unsubScores();
    };
  }, [authReady, uid, activeCompId]);

  const activeCompetition = useMemo(
    () => competitions.find((c) => c.id === activeCompId) ?? null,
    [competitions, activeCompId],
  );

  const leaderboard = useMemo(
    () => buildLeaderboard(contestants, criteria, judges, scoreSheets),
    [contestants, criteria, judges, scoreSheets],
  );

  const currentJudgeRecord = useMemo(
    () => judges.find((j) => j.uid === uid),
    [judges, uid],
  );

  const isOwner = Boolean(activeCompetition && uid && activeCompetition.ownerId === uid);
  const isAdmin = Boolean(
    user?.emailVerified && user?.email === 'nickey.thongprapa@gmail.com',
  );
  const currentJudgeDisplayName =
    currentJudgeRecord?.displayName || user?.displayName || 'กรรมการตัดสิน';

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleExportExcel = () => {
    if (!activeCompetition) return;
    exportCompetitionToExcel({
      competition: activeCompetition,
      criteria,
      judges,
      leaderboard,
    });
    showToast('ส่งออกรายงานผลคะแนนเป็นไฟล์ Excel (.xlsx) เรียบร้อยแล้ว');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-sm text-slate-500">กำลังเชื่อมต่อระบบเกณฑ์ทอง...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} signingIn={signingIn} errorText={authError} />;
  }

  const navItems: { id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    [
      { id: 'leaderboard', label: 'สรุปผลคะแนนรวม', icon: Trophy },
      { id: 'scoring', label: 'กรอกคะแนนกรรมการ', icon: ClipboardCheck },
      { id: 'setup', label: 'เกณฑ์และผู้เข้าแข่งขัน', icon: SlidersHorizontal },
      { id: 'judges', label: 'คณะกรรมการและรหัสห้อง', icon: Users },
    ];

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-slate-200">
      {/* Brand Zone */}
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <Award className="w-5 h-5 text-[#B4842B]" />
          <span className="font-display text-lg font-bold tracking-tight text-[#1E3A5F]">
            เกณฑ์ทอง
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="ปิดเมนู"
          className="lg:hidden p-1.5 text-slate-500 hover:bg-slate-100 rounded-md cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Competition Switcher */}
      <div className="p-4 border-b border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>รายการแข่งขันของท่าน</span>
          <span className="font-mono tabular-nums">{competitions.length}</span>
        </div>

        {competitions.length > 0 ? (
          <select
            aria-label="เลือกรายการแข่งขัน"
            value={activeCompId}
            onChange={(e) => {
              setActiveCompId(e.target.value);
              setMobileMenuOpen(false);
            }}
            className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-[#F8FAFC] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
          >
            {competitions.map((comp) => (
              <option key={comp.id} value={comp.id}>
                {comp.title}
              </option>
            ))}
          </select>
        ) : (
          <div className="text-xs text-slate-500 py-1">ยังไม่มีรายการแข่งขัน</div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setLobbyModal({ open: true, mode: 'create' });
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>สร้างใหม่</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLobbyModal({ open: true, mode: 'join' });
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#1E3A5F] bg-[#F0F4F8] hover:bg-[#D9E2EC] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>ใส่รหัสห้อง</span>
          </button>
        </div>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="เมนูหลัก">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={!activeCompetition}
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                isActive
                  ? 'bg-[#F0F4F8] text-[#1E3A5F] font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#1E3A5F]' : 'text-slate-400'}`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-sm font-medium text-slate-900 truncate">
            {currentJudgeDisplayName}
          </div>
          <div className="text-xs text-slate-500 truncate">
            {isOwner ? 'ผู้ดูแลรายการ' : activeCompetition ? 'กรรมการตัดสิน' : 'พร้อมใช้งาน'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          title="ออกจากระบบ"
          aria-label="ออกจากระบบ"
          className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent}</div>
          <button
            type="button"
            aria-label="ปิดแถบเมนู"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-900/40"
          />
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="เปิดเมนูนำทาง"
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                <span className="truncate">
                  {activeCompetition ? activeCompetition.category : 'ระบบจัดการคะแนนการแข่งขัน'}
                </span>
                {activeCompetition && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span className="font-mono tabular-nums text-[#1E3A5F] font-medium shrink-0">
                      ห้อง {activeCompetition.joinCode}
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-display text-base lg:text-lg font-semibold text-slate-900 truncate">
                {activeCompetition
                  ? `${VIEW_LABELS[activeView]} — ${activeCompetition.title}`
                  : 'เริ่มต้นใช้งานระบบเกณฑ์ทอง'}
              </h1>
            </div>
          </div>

          {activeCompetition && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span className="hidden sm:inline">ส่งออกรายงาน Excel</span>
              <span className="sm:hidden">Excel</span>
            </button>
          )}
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1400px] w-full mx-auto">
          {loadingComps ? (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : !activeCompetition ? (
            <div className="max-w-2xl mx-auto mt-8 bg-white border border-slate-200 rounded-xl p-8 lg:p-10 text-center">
              <Award className="w-10 h-10 text-[#B4842B] mx-auto" />
              <h2 className="mt-4 font-display text-2xl font-bold text-slate-900">
                ยินดีต้อนรับสู่ระบบเกณฑ์ทอง
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
                ท่านสามารถสร้างรายการแข่งขันใหม่พร้อมชุดเกณฑ์มาตรฐานงานศิลปหัตถกรรมนักเรียน
                หรือกรอกรหัสห้อง 6 หลักเพื่อเข้าร่วมเป็นกรรมการตัดสินในรายการที่มีอยู่แล้วได้ทันที
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setLobbyModal({ open: true, mode: 'create' })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#152A45] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>สร้างรายการแข่งขันใหม่</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLobbyModal({ open: true, mode: 'join' })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#1E3A5F] bg-[#F0F4F8] hover:bg-[#D9E2EC] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>เข้าร่วมด้วยรหัสห้อง 6 หลัก</span>
                </button>
              </div>
            </div>
          ) : loadingRoom ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeView === 'leaderboard' && (
                <LeaderboardView
                  competition={activeCompetition}
                  criteria={criteria}
                  judges={judges}
                  leaderboard={leaderboard}
                  onExportExcel={handleExportExcel}
                  onGoToScoring={() => setActiveView('scoring')}
                />
              )}

              {activeView === 'scoring' && (
                <JudgeScoringView
                  competition={activeCompetition}
                  criteria={criteria}
                  contestants={contestants}
                  scoreSheets={scoreSheets}
                  currentUserUid={user.uid}
                  currentJudgeName={currentJudgeDisplayName}
                  onNotify={showToast}
                  onGoToSetup={() => setActiveView('setup')}
                />
              )}

              {activeView === 'setup' && (
                <RubricSetupView
                  competition={activeCompetition}
                  criteria={criteria}
                  contestants={contestants}
                  currentUserUid={user.uid}
                  isOwnerOrAdmin={isOwner || isAdmin}
                  onNotify={showToast}
                />
              )}

              {activeView === 'judges' && (
                <JudgesRoomView
                  competition={activeCompetition}
                  judges={judges}
                  contestants={contestants}
                  criteria={criteria}
                  scoreSheets={scoreSheets}
                  currentUserUid={user.uid}
                  isOwner={isOwner}
                  isAdmin={isAdmin}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Create / Join Competition Modal */}
      <CompetitionLobbyModal
        isOpen={lobbyModal.open}
        canClose={true}
        initialMode={lobbyModal.mode}
        userUid={user.uid}
        userDisplayName={user.displayName || 'กรรมการตัดสิน'}
        existingCompetitionIds={competitions.map((c) => c.id)}
        onClose={() => setLobbyModal((prev) => ({ ...prev, open: false }))}
        onSuccess={(compId, message) => {
          setActiveCompId(compId);
          setLobbyModal((prev) => ({ ...prev, open: false }));
          setActiveView('scoring');
          showToast(message);
        }}
      />

      {/* Clean Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#1E3A5F] text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2.5 text-sm max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[#EBD392] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
