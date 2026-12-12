/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { LogOut, ShieldAlert } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel.tsx';
import { LoginView } from './components/LoginView.tsx';
import { StudyGuideView } from './components/StudyGuideView.tsx';
import { COURSE_TOPICS_DATA } from './data/courseData.ts';
import type {
  ProtectionSettings,
  PublicUser,
  StudyProgressState,
} from './types/study.ts';
import {
  getProtectionSettings,
  getUserProgress,
  needsInitialAdminSetup,
} from './utils/localAuthStore.ts';

type ActiveView = 'study' | 'admin';

export default function App() {
  const [needsSetup, setNeedsSetup] = useState<boolean>(() => needsInitialAdminSetup());
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [settings, setSettings] = useState<ProtectionSettings>(() => getProtectionSettings());
  const [activeView, setActiveView] = useState<ActiveView>('study');
  const [initialProgress, setInitialProgress] = useState<StudyProgressState | null>(null);
  const [protectionBanner, setProtectionBanner] = useState('');

  // Client-side restriction against downloading page HTML, viewing source, DevTools, and copying text
  useEffect(() => {
    if (!currentUser || !settings.restrictCopyAndSource) return;

    function showBlockedNotice(message: string) {
      setProtectionBanner(message);
    }

    function isEditableTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
    }

    function handleContextMenu(e: MouseEvent) {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      showBlockedNotice('Right-click and page saving are restricted on this protected workbook.');
    }

    function handleCopyOrCut(e: ClipboardEvent) {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      showBlockedNotice('Copying course content is disabled to protect the workbook.');
    }

    function handleDragStart(e: DragEvent) {
      e.preventDefault();
    }

    function handleKeyDown(e: KeyboardEvent) {
      const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
      if (!key) return;
      const mod = e.ctrlKey || e.metaKey;

      if (mod && (key === 's' || key === 'u' || key === 'p')) {
        e.preventDefault();
        showBlockedNotice('Saving, printing, and viewing source code of this page are restricted.');
        return;
      }

      if (
        e.key === 'F12' ||
        (mod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) ||
        (e.metaKey && e.altKey && (key === 'i' || key === 'j' || key === 'u'))
      ) {
        e.preventDefault();
        showBlockedNotice('Developer tools and source inspection are restricted on this page.');
        return;
      }

      if (mod && (key === 'c' || key === 'x') && !isEditableTarget(e.target)) {
        e.preventDefault();
        showBlockedNotice('Copying study content is disabled.');
      }
    }

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('dragstart', handleDragStart);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('dragstart', handleDragStart);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentUser, settings.restrictCopyAndSource]);

  useEffect(() => {
    if (!protectionBanner) return;
    const timer = window.setTimeout(() => setProtectionBanner(''), 3500);
    return () => window.clearTimeout(timer);
  }, [protectionBanner]);

  function handleAuthenticated(payload: {
    user: PublicUser;
    settings: ProtectionSettings;
  }) {
    setCurrentUser(payload.user);
    setSettings(payload.settings);
    setNeedsSetup(false);
    setInitialProgress(getUserProgress(payload.user.id));
    setActiveView(payload.user.role === 'admin' ? 'admin' : 'study');
  }

  function handleOpenStudyGuide() {
    if (currentUser) {
      setInitialProgress(getUserProgress(currentUser.id));
    }
    setActiveView('study');
  }

  function handleLogout() {
    setCurrentUser(null);
    setInitialProgress(null);
    setActiveView('study');
    setProtectionBanner('');
    setNeedsSetup(needsInitialAdminSetup());
  }

  if (!currentUser) {
    return (
      <LoginView
        needsAdminSetup={needsSetup}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="page-grid protected-surface">
      {/* HEADER & SESSION BAR */}
      <header className="masthead">
        <div className="index-bar">
          <span>SIA Door Supervisor Refresher &amp; Physical Intervention</span>
          <div className="session-strip">
            <span className="index-bar-tag">
              Signed in: {currentUser.username} ({currentUser.role})
            </span>
            {currentUser.role === 'admin' && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => {
                  if (activeView === 'admin') {
                    handleOpenStudyGuide();
                  } else {
                    setActiveView('admin');
                  }
                }}
              >
                {activeView === 'admin' ? 'View Study Guide' : 'Admin Panel'}
              </button>
            )}
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleLogout}
            >
              <LogOut size={14} aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
        <h1>Door Supervisor Refresher &amp; Physical Intervention Study Guide</h1>
        <p className="masthead-lede">
          A structured UK self-study workbook covering effective search procedures, safeguarding
          vulnerable people, counter-terrorism, spiking prevention, and physical intervention.
        </p>
      </header>

      {protectionBanner && (
        <div
          className="inline-notice inline-notice--error"
          role="alert"
          style={{
            marginTop: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <ShieldAlert size={18} aria-hidden="true" />
          <span>{protectionBanner}</span>
        </div>
      )}

      {activeView === 'admin' && currentUser.role === 'admin' ? (
        <AdminPanel
          currentUser={currentUser}
          settings={settings}
          onSettingsUpdated={setSettings}
          onOpenStudyGuide={handleOpenStudyGuide}
        />
      ) : (
        <StudyGuideView
          userId={currentUser.id}
          topics={COURSE_TOPICS_DATA}
          initialProgress={initialProgress || getUserProgress(currentUser.id)}
          settings={settings}
        />
      )}

      <footer className="site-footer">
        <strong>Source Attribution:</strong> Prepared from{' '}
        <em>3a-Online DS Refresher study material (v1)</em>,{' '}
        <em>3b-Online Refresher - Test QA-V1</em>, <em>4a-Physical Intervention Study Guide-2026</em>,
        and <em>4b-Physical Intervention Quiz (2026)</em>, underpinned by the Pearson BTEC
        specification and UK counter-terrorism and safeguarding guidance (MI5, ACT, SCaN). Written
        in UK English for adult learners.
      </footer>
    </div>
  );
}
