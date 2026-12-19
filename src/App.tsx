import { useCallback, useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import {
  clearStudentSession,
  loadStudentSession,
  saveStudentSession,
  type StudentSession,
} from './lib/islandLogic';
import { clearLegacySharedGameStorage } from './game/game1SyncLogic';
import {
  refreshStudentSession,
  signOutTeacher,
} from './lib/supabaseService';
import { Compass, Loader2 } from 'lucide-react';
import { LoginPortal } from './components/LoginPortal';
import { IslandMapView } from './components/IslandMapView';
import { TeacherDashboard } from './components/TeacherDashboard';
import { EntryDiagnosticTest } from './components/EntryDiagnosticTest';
import { hasCompletedDiagnosticTest } from './lib/diagnosticService';
import { Game1Kitchen } from './components/Game1Kitchen';
import { Game2Bridge } from './components/Game2Bridge';
import { Game3Race } from './components/Game3Race';
import { Game4Factory } from './components/Game4Factory';
import { BgmControl } from './components/BgmControl';
import { bgmManager } from './lib/bgmManager';
import { sfxManager } from './lib/sfxManager';
import { getBgmThemeForRoute } from './lib/bgmLogic';

type AppRoute =
  | 'login'
  | 'diagnostic_checking'
  | 'diagnostic'
  | 'island_map'
  | 'game1'
  | 'game2'
  | 'game3'
  | 'game4'
  | 'teacher_dashboard';

function getAutostartMode(): '1' | '2' | '3' | '4' | 'diagnostic' | null {
  if (typeof window === 'undefined') return null;
  const val = new URLSearchParams(window.location.search).get('autostart');
  if (val === '1' || val === '2' || val === '3' || val === '4' || val === 'diagnostic') {
    return val;
  }
  return null;
}

const DEMO_DIAGNOSTIC_STUDENT: StudentSession = {
  studentId: 'demo-preview-student',
  fullName: 'Học sinh thử nghiệm',
  classId: 'demo-class',
  className: 'Lớp 4A',
  classCode: '4A',
  totalStars: 0,
  classUnlockedGames: { game1: true, game2: false, game3: false, game4: false },
  studentUnlockedOverride: null,
};

function getInitialGameLevel(): number | undefined {
  if (typeof window === 'undefined') return undefined;
  const raw = Number(new URLSearchParams(window.location.search).get('level'));
  return Number.isInteger(raw) && raw >= 1 && raw <= 9 ? raw : undefined;
}

export default function App() {
  const [studentSession, setStudentSession] = useState<StudentSession | null>(() =>
    loadStudentSession()
  );
  const [teacherUser, setTeacherUser] = useState<{ id: string; email: string } | null>(null);
  const [route, setRoute] = useState<AppRoute>(() => {
    const auto = getAutostartMode();
    if (auto === '1') return 'game1';
    if (auto === '2') return 'game2';
    if (auto === '3') return 'game3';
    if (auto === '4') return 'game4';
    if (auto === 'diagnostic') return 'diagnostic';
    return loadStudentSession() ? 'diagnostic_checking' : 'login';
  });

  // Sync context-aware BGM theme & silence global SFX click sounds on Teacher Dashboard
  useEffect(() => {
    const isTeacherScreen = route === 'teacher_dashboard' && Boolean(teacherUser);
    const activeRoute = isTeacherScreen ? 'teacher_dashboard' : route === 'teacher_dashboard' ? 'login' : route;
    bgmManager.setTheme(getBgmThemeForRoute(activeRoute));
    sfxManager.setTeacherMode(isTeacherScreen);
  }, [route, teacherUser]);

  // Install global zero-latency SFX click delegation & DOM feedback observer once
  useEffect(() => {
    return sfxManager.installGlobalListeners();
  }, []);

  // Check diagnostic gate whenever entering 'diagnostic_checking' with a student session
  useEffect(() => {
    if (route !== 'diagnostic_checking') return;
    if (!studentSession) {
      setRoute('login');
      return;
    }

    let active = true;
    hasCompletedDiagnosticTest(studentSession.studentId)
      .then(({ completed }) => {
        if (!active) return;
        setRoute(completed ? 'island_map' : 'diagnostic');
      })
      .catch(() => {
        if (!active) return;
        setRoute('diagnostic');
      });

    return () => {
      active = false;
    };
  }, [route, studentSession?.studentId]);

  // Clear legacy shared game/chat storage & restore Supabase Teacher Auth session on mount
  useEffect(() => {
    clearLegacySharedGameStorage();
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user;
      if (user && !getAutostartMode()) {
        setTeacherUser({ id: user.id, email: user.email ?? 'Giáo viên' });
        setRoute('teacher_dashboard');
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        setTeacherUser({ id: session.user.id, email: session.user.email ?? 'Giáo viên' });
      } else {
        setTeacherUser(null);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Refresh student's latest total_stars and unlocked_games directly from Supabase when on Island Map
  useEffect(() => {
    if (route !== 'island_map' || !studentSession) return;
    let active = true;

    refreshStudentSession(studentSession.studentId, studentSession.classId)
      .then((fresh) => {
        if (!active || !fresh) return;
        saveStudentSession(fresh);
        setStudentSession(fresh);
      })
      .catch(() => {
        // Keep current session if temporarily offline
      });

    return () => {
      active = false;
    };
  }, [route, studentSession?.studentId, studentSession?.classId]);

  const handleStudentLoginSuccess = useCallback((session: StudentSession) => {
    clearLegacySharedGameStorage();
    saveStudentSession(session);
    setStudentSession(session);
    setRoute('diagnostic_checking');
  }, []);

  const handleTeacherLoginSuccess = useCallback((teacher: { id: string; email: string }) => {
    clearLegacySharedGameStorage();
    clearStudentSession();
    setStudentSession(null);
    setTeacherUser(teacher);
    setRoute('teacher_dashboard');
  }, []);

  const handleStudentLogout = useCallback(() => {
    clearLegacySharedGameStorage();
    clearStudentSession();
    setStudentSession(null);
    setRoute('login');
  }, []);

  const handleTeacherLogout = useCallback(async () => {
    try {
      await signOutTeacher();
    } catch {
      // Clear local route even if network sign-out fails
    }
    setTeacherUser(null);
    setRoute('login');
  }, []);

  const handleStudentTotalStarsChange = useCallback((totalStars: number) => {
    if (!Number.isFinite(totalStars) || totalStars < 0) return;
    const rounded = Math.round(totalStars);
    setStudentSession((prev) => {
      if (!prev) return prev;
      const synced: StudentSession = { ...prev, totalStars: rounded };
      saveStudentSession(synced);
      return synced;
    });
  }, []);

  let content: React.ReactNode;

  if (route === 'game1') {
    content = (
      <div className="h-screen w-full overflow-hidden">
        <Game1Kitchen
          key={studentSession?.studentId ?? 'guest'}
          student={studentSession}
          autoStartPlaying
          onTotalStarsChange={handleStudentTotalStarsChange}
          onBackToMap={() => {
            setRoute(studentSession ? 'island_map' : 'login');
          }}
        />
      </div>
    );
  } else if (route === 'game2') {
    content = (
      <div className="h-screen w-full overflow-hidden">
        <Game2Bridge
          key={studentSession?.studentId ?? 'guest-game2'}
          student={studentSession}
          currentStars={studentSession?.totalStars ?? 0}
          initialLevel={getInitialGameLevel()}
          onTotalStarsChange={handleStudentTotalStarsChange}
          onBackToMap={() => {
            setRoute(studentSession ? 'island_map' : 'login');
          }}
        />
      </div>
    );
  } else if (route === 'game3') {
    content = (
      <div className="h-screen w-full overflow-hidden">
        <Game3Race
          key={studentSession?.studentId ?? 'guest-game3'}
          student={studentSession}
          currentStars={studentSession?.totalStars ?? 0}
          initialLevel={getInitialGameLevel()}
          onTotalStarsChange={handleStudentTotalStarsChange}
          onBackToMap={() => {
            setRoute(studentSession ? 'island_map' : 'login');
          }}
        />
      </div>
    );
  } else if (route === 'game4') {
    content = (
      <div className="h-screen w-full overflow-hidden">
        <Game4Factory
          key={studentSession?.studentId ?? 'guest-game4'}
          student={studentSession}
          currentStars={studentSession?.totalStars ?? 0}
          initialLevel={getInitialGameLevel()}
          onBackToMap={() => {
            setRoute(studentSession ? 'island_map' : 'login');
          }}
        />
      </div>
    );
  } else if (route === 'teacher_dashboard' && teacherUser) {
    content = (
      <TeacherDashboard
        teacher={teacherUser}
        onLogout={handleTeacherLogout}
      />
    );
  } else if (route === 'diagnostic_checking') {
    content = (
      <div
        className="w-full h-[100dvh] bg-[#FFFBF2] flex flex-col items-center justify-center p-6 text-center gap-3"
        data-testid="diagnostic-gate-loading"
      >
        <div className="w-12 h-12 rounded-2xl bg-amber-400 border-2 border-[#5C3A21] shadow-[0_3px_0_#5C3A21] flex items-center justify-center">
          <Compass className="w-6 h-6 text-[#3B2314]" />
        </div>
        <div className="flex items-center gap-2 font-display font-extrabold text-xl text-[#3B2314]">
          <Loader2 className="w-5 h-5 text-amber-600 animate-spin" />
          <span>Đang chuẩn bị hành trình trên Đảo Tỉ Lệ...</span>
        </div>
        <p className="text-sm font-bold text-[#7C4D27]">
          Em đợi một chút xíu nhé!
        </p>
      </div>
    );
  } else if (route === 'diagnostic') {
    const activeStudent = studentSession ?? DEMO_DIAGNOSTIC_STUDENT;
    content = (
      <EntryDiagnosticTest
        key={activeStudent.studentId}
        student={activeStudent}
        onComplete={(routing) => {
          if (studentSession && routing) {
            const updated: StudentSession = {
              ...studentSession,
              studentUnlockedOverride: routing.unlockedGames,
              assignedStartLevel: routing.startLevels,
            };
            saveStudentSession(updated);
            setStudentSession(updated);
          }
          setRoute(studentSession ? 'island_map' : 'login');
        }}
      />
    );
  } else if (route === 'island_map' && studentSession) {
    content = (
      <IslandMapView
        session={studentSession}
        onEnterGame1={() => setRoute('game1')}
        onEnterGame2={() => setRoute('game2')}
        onEnterGame3={() => setRoute('game3')}
        onEnterGame4={() => setRoute('game4')}
        onLogout={handleStudentLogout}
      />
    );
  } else {
    content = (
      <LoginPortal
        onStudentLoginSuccess={handleStudentLoginSuccess}
        onTeacherLoginSuccess={handleTeacherLoginSuccess}
      />
    );
  }

  return (
    <>
      {content}
      <BgmControl screen={route} />
    </>
  );
}
