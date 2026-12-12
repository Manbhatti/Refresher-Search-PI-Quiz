import { type FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import type { ProtectionSettings, PublicUser } from '../types/study.ts';
import {
  authenticateUser,
  claimInitialAdmin,
  importStudentInviteFromUrl,
} from '../utils/localAuthStore.ts';

interface LoginViewProps {
  needsAdminSetup: boolean;
  onAuthenticated: (payload: {
    user: PublicUser;
    settings: ProtectionSettings;
  }) => void;
}

export function LoginView({ needsAdminSetup, onAuthenticated }: LoginViewProps) {
  const [username, setUsername] = useState(needsAdminSetup ? 'admin' : '');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [inviteNotice, setInviteNotice] = useState('');
  const [localNeedsSetup, setLocalNeedsSetup] = useState(needsAdminSetup);

  useEffect(() => {
    const importedUsername = importStudentInviteFromUrl();
    if (importedUsername) {
      setUsername(importedUsername);
      setLocalNeedsSetup(false);
      setInviteNotice(
        `Student profile "${importedUsername}" loaded. Enter your assigned password to sign in.`
      );
    }
  }, []);

  useEffect(() => {
    setLocalNeedsSetup(needsAdminSetup);
  }, [needsAdminSetup]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      const result = localNeedsSetup
        ? await claimInitialAdmin(username, password, fullName)
        : await authenticateUser(username, password);

      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }

      onAuthenticated({
        user: result.user,
        settings: result.settings,
      });
    } catch {
      setErrorMsg('Unable to sign in. Please check your browser settings and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-grid">
      <header className="masthead">
        <div className="index-bar">
          <span>SIA Door Supervisor Refresher &amp; Physical Intervention</span>
          <span className="index-bar-tag">Protected Workbook 2026–27</span>
        </div>
        <h1>Door Supervisor Refresher &amp; Physical Intervention Study Guide</h1>
        <p className="masthead-lede">
          Restricted online self-study workbook covering effective search procedures, safeguarding
          vulnerable people, counter-terrorism, spiking prevention, and physical intervention. Sign
          in with your assigned username and password to access the course material.
        </p>
      </header>

      <section className="major-section" aria-labelledby="auth-heading">
        <h2 id="auth-heading" className="major-heading">
          <span className="step-badge">{localNeedsSetup ? '1' : 'ID'}</span>
          {localNeedsSetup
            ? 'Initial Administrator Account Setup'
            : 'Candidate & Administrator Sign-In'}
        </h2>
        <p className="section-intro">
          {localNeedsSetup
            ? 'No administrator password has been claimed on this browser yet. Create the primary administrator username and password below to unlock the portal and manage student accounts.'
            : 'Enter the simple username and password issued by your training administrator. Course materials are protected against copying, saving, and printing.'}
        </p>

        <div className="auth-split-grid">
          <div className="handbook-panel">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '1rem',
                paddingBottom: '0.75rem',
                borderBottom: '1px solid var(--outline-variant)',
              }}
            >
              {localNeedsSetup ? (
                <UserCheck size={20} color="#142b4d" aria-hidden="true" />
              ) : (
                <Lock size={20} color="#142b4d" aria-hidden="true" />
              )}
              <h3 style={{ margin: 0, color: 'var(--primary)', fontWeight: 800 }}>
                {localNeedsSetup ? 'Create Administrator Credentials' : 'Sign In to Study Portal'}
              </h3>
            </div>

            {inviteNotice && (
              <div
                className="inline-notice inline-notice--success"
                role="status"
                style={{ marginBottom: '1rem' }}
              >
                {inviteNotice}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="field-group" style={{ marginBottom: '1rem' }}>
                <label className="field-label" htmlFor="login-username">
                  Username
                </label>
                <span className="field-hint">
                  3–40 characters (letters, numbers, dots, underscores, or hyphens).
                </span>
                <input
                  id="login-username"
                  className="text-input"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={localNeedsSetup ? 'admin' : 'Enter your username'}
                />
              </div>

              {localNeedsSetup && (
                <div className="field-group" style={{ marginBottom: '1rem' }}>
                  <label className="field-label" htmlFor="login-fullname">
                    Administrator Name (Optional)
                  </label>
                  <input
                    id="login-fullname"
                    className="text-input"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Course Administrator"
                  />
                </div>
              )}

              <div className="field-group" style={{ marginBottom: '1.25rem' }}>
                <label className="field-label" htmlFor="login-password">
                  Password
                </label>
                <span className="field-hint">
                  {localNeedsSetup
                    ? 'Choose an administrator password (minimum 4 characters).'
                    : 'Enter your assigned password.'}
                </span>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'stretch' }}>
                  <input
                    id="login-password"
                    className="text-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={localNeedsSetup ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff size={18} aria-hidden="true" />
                    ) : (
                      <Eye size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  className="inline-notice inline-notice--error"
                  role="alert"
                  style={{ marginBottom: '1rem' }}
                >
                  {errorMsg}
                </div>
              )}

              <div className="btn-row">
                <button type="submit" className="btn" disabled={submitting}>
                  {submitting
                    ? 'Verifying...'
                    : localNeedsSetup
                      ? 'Save Admin Account & Enter'
                      : 'Sign In to Study Guide'}
                </button>
              </div>
            </form>
          </div>

          <div className="handbook-panel handbook-panel--amber">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '1rem',
                paddingBottom: '0.75rem',
                borderBottom: '1px solid var(--outline-variant)',
              }}
            >
              <ShieldCheck size={20} color="#92400e" aria-hidden="true" />
              <h3 style={{ margin: 0, color: 'var(--primary)', fontWeight: 800 }}>
                Protected Course Access &amp; Syllabus
              </h3>
            </div>

            <div className="inset inset--amber">
              <strong>Content &amp; Download Restrictions:</strong>
              <p style={{ margin: '0.35rem 0 0' }}>
                All study units, flip cards, and knowledge tests are unlocked only after sign-in.
                Saving the webpage, viewing source code, copying text, and browser printing are
                restricted.
              </p>
            </div>

            <div className="req-table-wrap" style={{ marginBottom: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Workbook Module</th>
                    <th>Study Time</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>Topic 1: Effective Search Procedures</strong>
                    </td>
                    <td className="num-cell">30 mins</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Topic 2: Keeping Vulnerable People Safe</strong>
                    </td>
                    <td className="num-cell">1 hr 50 mins</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Topic 3: Terror Threats &amp; Operative Role</strong>
                    </td>
                    <td className="num-cell">1 hr 40 mins</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Topic 4: Safeguarding from Spiking</strong>
                    </td>
                    <td className="num-cell">45 mins</td>
                  </tr>
                  <tr>
                    <td>
                      <strong>Section 2: Physical Intervention (80% pass)</strong>
                    </td>
                    <td className="num-cell">5 hrs</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <strong>Source Attribution:</strong> Prepared from{' '}
        <em>3a-Online DS Refresher study material (v1)</em>,{' '}
        <em>3b-Online Refresher - Test QA-V1</em>, <em>4a-Physical Intervention Study Guide-2026</em>,
        and <em>4b-Physical Intervention Quiz (2026)</em>, underpinned by the Pearson BTEC
        specification.
      </footer>
    </div>
  );
}
