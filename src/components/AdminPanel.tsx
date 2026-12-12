import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Copy,
  KeyRound,
  RefreshCw,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type { ProtectionSettings, PublicUser, UserRole } from '../types/study.ts';
import {
  buildStudentAccessLink,
  createManagedUser,
  deleteManagedUser,
  getProtectionSettings,
  listAllUsers,
  updateManagedUser,
  updateProtectionSettings,
} from '../utils/localAuthStore.ts';

interface AdminPanelProps {
  currentUser: PublicUser;
  settings: ProtectionSettings;
  onSettingsUpdated: (settings: ProtectionSettings) => void;
  onOpenStudyGuide: () => void;
}

export function AdminPanel({
  currentUser,
  settings,
  onSettingsUpdated,
  onOpenStudyGuide,
}: AdminPanelProps) {
  const [users, setUsers] = useState<PublicUser[]>([]);

  // Create user form
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('learner');
  const [newFullName, setNewFullName] = useState('');
  const [newCollege, setNewCollege] = useState('Mantec College UK');
  const [creating, setCreating] = useState(false);
  const [createNotice, setCreateNotice] = useState<{
    type: 'success' | 'error';
    text: string;
    inviteUrl?: string;
  } | null>(null);

  // Inline password reset & table actions
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Dedicated Remove Student panel
  const [removeSearch, setRemoveSearch] = useState('');
  const [selectedRemoveId, setSelectedRemoveId] = useState('');
  const [removeArmed, setRemoveArmed] = useState(false);
  const [removeNotice, setRemoveNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const refreshUsers = useCallback(() => {
    setUsers(listAllUsers());
    onSettingsUpdated(getProtectionSettings());
  }, [onSettingsUpdated]);

  useEffect(() => {
    refreshUsers();
  }, [refreshUsers]);

  function generateSimplePassword() {
    const words = ['Guard', 'Safe', 'Door', 'Sia', 'Shield', 'Tutor', 'Venue'];
    const word = words[Math.floor(Math.random() * words.length)];
    const digits = Math.floor(1000 + Math.random() * 9000);
    setNewPassword(`${word}${digits}`);
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setCreateNotice(null);
    setCreating(true);

    try {
      const result = await createManagedUser({
        username: newUsername,
        password: newPassword,
        role: newRole,
        fullName: newFullName,
        collegeName: newCollege,
      });

      if (!result.ok) {
        setCreateNotice({ type: 'error', text: result.error });
        return;
      }

      const inviteUrl =
        result.user.role === 'learner' ? buildStudentAccessLink(result.user.id) || undefined : undefined;

      setCreateNotice({
        type: 'success',
        text: `Account created for "${result.user.username}" (${result.user.role}) with password "${newPassword}".`,
        inviteUrl,
      });
      setNewUsername('');
      setNewPassword('');
      setNewFullName('');
      setNewRole('learner');
      refreshUsers();
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyInviteLink(userId: string, username: string) {
    const url = buildStudentAccessLink(userId);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setActionNotice({
        type: 'success',
        text: `Copied student login link for "${username}". Send this link + their password so they can sign in on any device.`,
      });
    } catch {
      setActionNotice({
        type: 'error',
        text: 'Could not copy to clipboard automatically. Check browser permissions.',
      });
    }
  }

  async function handleToggleActive(user: PublicUser) {
    setActionNotice(null);
    const result = await updateManagedUser(user.id, currentUser.id, {
      active: !user.active,
    });
    if (!result.ok) {
      setActionNotice({ type: 'error', text: result.error });
      return;
    }
    setActionNotice({
      type: 'success',
      text: `Account "${user.username}" is now ${!user.active ? 'Active' : 'Disabled'}.`,
    });
    refreshUsers();
  }

  async function handleSaveResetPassword(user: PublicUser) {
    setActionNotice(null);
    const result = await updateManagedUser(user.id, currentUser.id, {
      password: resetPasswordValue,
    });
    if (!result.ok) {
      setActionNotice({ type: 'error', text: result.error });
      return;
    }
    setActionNotice({
      type: 'success',
      text: `Password updated for "${user.username}".`,
    });
    setResetUserId(null);
    setResetPasswordValue('');
    refreshUsers();
  }

  function handleDeleteUser(user: PublicUser) {
    setActionNotice(null);
    const result = deleteManagedUser(user.id, currentUser.id);
    if (!result.ok) {
      setActionNotice({ type: 'error', text: result.error });
      return;
    }
    setActionNotice({
      type: 'success',
      text: `Deleted user "${user.username}".`,
    });
    refreshUsers();
  }

  function handleTogglePdfExport(allowPdfReportExport: boolean) {
    const next = updateProtectionSettings({ allowPdfReportExport });
    onSettingsUpdated(next);
    setActionNotice({
      type: 'success',
      text: allowPdfReportExport
        ? 'Learner PDF Progress Report downloads are now enabled.'
        : 'Learner PDF Progress Report downloads are now disabled.',
    });
  }

  const learners = users.filter((u) => u.role === 'learner');
  const filteredLearners = learners.filter((u) => {
    const q = removeSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      u.collegeName.toLowerCase().includes(q)
    );
  });
  const selectedStudentToRemove = learners.find((u) => u.id === selectedRemoveId) || null;

  function handleRemoveSelectedStudent() {
    if (!selectedStudentToRemove) return;
    setRemoveNotice(null);

    if (!removeArmed) {
      setRemoveArmed(true);
      return;
    }

    const result = deleteManagedUser(selectedStudentToRemove.id, currentUser.id);
    if (!result.ok) {
      setRemoveNotice({ type: 'error', text: result.error });
      return;
    }
    setRemoveNotice({
      type: 'success',
      text: `Student "${selectedStudentToRemove.username}" and their saved progress have been permanently removed.`,
    });
    setSelectedRemoveId('');
    setRemoveArmed(false);
    refreshUsers();
  }

  const activeCount = users.filter((u) => u.active).length;

  return (
    <div>
      <section className="major-section" aria-labelledby="admin-heading">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1rem',
            marginBottom: '1rem',
          }}
        >
          <div>
            <h2 id="admin-heading" className="major-heading">
              <span className="step-badge step-badge--amber">ADM</span>
              Administrator Control Panel
            </h2>
            <p className="section-intro" style={{ marginBottom: 0 }}>
              Create simple username and password accounts for students, remove student accounts,
              and manage content download restrictions.
            </p>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" onClick={onOpenStudyGuide}>
              Open Study Workbook
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Total Accounts</div>
            <div className="kpi-value">{users.length}</div>
            <div className="kpi-sub">{activeCount} active accounts</div>
          </div>
          <div className="kpi-card kpi-card--amber">
            <div className="kpi-label">Registered Students</div>
            <div className="kpi-value">{learners.length}</div>
            <div className="kpi-sub">Individual workbook logins</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Code &amp; Page Protection</div>
            <div className="kpi-value" style={{ fontSize: '1.35rem' }}>
              Enforced
            </div>
            <div className="kpi-sub">Save Page, Source, Copy &amp; Print blocked</div>
          </div>
        </div>

        {/* Create User Form */}
        <div className="handbook-panel" style={{ marginBottom: '2rem' }}>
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
            <UserPlus size={20} color="#142b4d" aria-hidden="true" />
            <h3 style={{ margin: 0, color: 'var(--primary)', fontWeight: 800 }}>
              Create Simple Username &amp; Password
            </h3>
          </div>

          <form onSubmit={handleCreateUser}>
            <div className="reg-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="admin-new-username">
                  Username
                </label>
                <span className="field-hint">Example: student01 or john.smith</span>
                <input
                  id="admin-new-username"
                  className="text-input"
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="e.g. student01"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="admin-new-password">
                  Password
                </label>
                <span className="field-hint">Simple password (minimum 4 characters)</span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    id="admin-new-password"
                    className="text-input"
                    type="text"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="e.g. Guard2026"
                  />
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={generateSimplePassword}
                  >
                    Generate
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="admin-new-role">
                  Account Role
                </label>
                <span className="field-hint">Students see the study guide only</span>
                <select
                  id="admin-new-role"
                  className="text-input"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                >
                  <option value="learner">Student (Study Guide)</option>
                  <option value="admin">Administrator (Full Access)</option>
                </select>
              </div>
            </div>

            <div className="reg-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="admin-new-fullname">
                  Candidate Full Name (Optional)
                </label>
                <input
                  id="admin-new-fullname"
                  className="text-input"
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Pre-fills registration name"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="admin-new-college">
                  College / Training Centre
                </label>
                <input
                  id="admin-new-college"
                  className="text-input"
                  type="text"
                  value={newCollege}
                  onChange={(e) => setNewCollege(e.target.value)}
                />
              </div>
            </div>

            <div className="btn-row">
              <button type="submit" className="btn btn--amber" disabled={creating}>
                <UserPlus size={18} aria-hidden="true" />
                {creating ? 'Creating Account...' : 'Create User Account'}
              </button>
            </div>

            {createNotice && (
              <div
                className={`inline-notice ${
                  createNotice.type === 'success'
                    ? 'inline-notice--success'
                    : 'inline-notice--error'
                }`}
                role="status"
              >
                <div>{createNotice.text}</div>
                {createNotice.inviteUrl && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => {
                        void navigator.clipboard.writeText(createNotice.inviteUrl || '');
                      }}
                    >
                      <Copy size={14} aria-hidden="true" />
                      Copy Student Login Link (For Other Devices)
                    </button>
                  </div>
                )}
              </div>
            )}
          </form>
        </div>

        {/* Dedicated Remove Student Panel */}
        <div className="handbook-panel handbook-panel--red" style={{ marginBottom: '2rem' }}>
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
            <UserMinus size={20} color="#b91c1c" aria-hidden="true" />
            <h3 style={{ margin: 0, color: 'var(--error)', fontWeight: 800 }}>
              Remove Student Account
            </h3>
          </div>

          <p className="field-hint" style={{ marginTop: 0, marginBottom: '1rem' }}>
            Search or select a student account below to revoke their access and delete their saved
            study progress.
          </p>

          <div className="reg-grid">
            <div className="field-group">
              <label className="field-label" htmlFor="admin-remove-search">
                Filter Students
              </label>
              <span className="field-hint">Search by username, name, or college</span>
              <input
                id="admin-remove-search"
                className="text-input"
                type="text"
                value={removeSearch}
                onChange={(e) => {
                  setRemoveSearch(e.target.value);
                  setRemoveArmed(false);
                }}
                placeholder="Type username or student name..."
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="admin-remove-select">
                Select Student to Remove ({filteredLearners.length})
              </label>
              <span className="field-hint">Choose the student account to delete</span>
              <select
                id="admin-remove-select"
                className="text-input"
                value={selectedRemoveId}
                onChange={(e) => {
                  setSelectedRemoveId(e.target.value);
                  setRemoveArmed(false);
                  setRemoveNotice(null);
                }}
                disabled={filteredLearners.length === 0}
              >
                <option value="">
                  {filteredLearners.length === 0
                    ? learners.length === 0
                      ? 'No student accounts created yet'
                      : 'No matching students found'
                    : '-- Select a student account --'}
                </option>
                {filteredLearners.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.username}
                    {student.fullName ? ` — ${student.fullName}` : ''} (
                    {student.progressSummary ? `${student.progressSummary.overallPct}%` : '0%'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedStudentToRemove && (
            <div className="inset inset--red" style={{ marginBottom: '1rem' }}>
              <strong>Selected Student Record:</strong>
              <div style={{ marginTop: '0.35rem', fontSize: '0.94rem' }}>
                <span>
                  <strong>Username:</strong> {selectedStudentToRemove.username}
                </span>{' '}
                ·{' '}
                <span>
                  <strong>Name:</strong> {selectedStudentToRemove.fullName || 'Not set'}
                </span>{' '}
                ·{' '}
                <span>
                  <strong>College:</strong> {selectedStudentToRemove.collegeName}
                </span>{' '}
                ·{' '}
                <span>
                  <strong>Progress:</strong>{' '}
                  {selectedStudentToRemove.progressSummary?.overallPct ?? 0}%
                </span>
              </div>
            </div>
          )}

          <div className="btn-row">
            <button
              type="button"
              className="btn btn--danger"
              disabled={!selectedStudentToRemove}
              onClick={handleRemoveSelectedStudent}
            >
              <Trash2 size={16} aria-hidden="true" />
              {removeArmed ? 'Confirm Permanent Removal' : 'Remove Student'}
            </button>

            {removeArmed && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setRemoveArmed(false)}
              >
                Cancel
              </button>
            )}
          </div>

          {removeArmed && selectedStudentToRemove && (
            <div className="inline-notice inline-notice--error" role="status">
              Click &quot;Confirm Permanent Removal&quot; to delete student{' '}
              <strong>{selectedStudentToRemove.username}</strong>. This action cannot be undone.
            </div>
          )}

          {removeNotice && (
            <div
              className={`inline-notice ${
                removeNotice.type === 'success'
                  ? 'inline-notice--success'
                  : 'inline-notice--error'
              }`}
              role="status"
            >
              {removeNotice.text}
            </div>
          )}
        </div>

        {/* Content & Download Restriction Settings */}
        <div className="handbook-panel handbook-panel--amber" style={{ marginBottom: '2rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.75rem',
              paddingBottom: '0.75rem',
              borderBottom: '1px solid var(--outline-variant)',
            }}
          >
            <Shield size={20} color="#92400e" aria-hidden="true" />
            <h3 style={{ margin: 0, color: 'var(--primary)', fontWeight: 800 }}>
              Content, Code &amp; Page Download Restrictions
            </h3>
          </div>

          <div className="inset">
            <strong>Active Browser &amp; Page Protections:</strong>
            <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
              <li>
                <strong>Login Gate:</strong> Study notes, flip cards, and questions remain hidden
                until the student signs in.
              </li>
              <li>
                <strong>Page &amp; Source Protection:</strong> Right-click menus, text selection and
                clipboard copying of study material, Save Page (<code>Ctrl/Cmd+S</code>), View
                Source (<code>Ctrl/Cmd+U</code>), DevTools shortcuts, and browser printing are
                restricted.
              </li>
            </ul>
          </div>

          <div className="checkbox-row" style={{ marginBottom: 0 }}>
            <input
              id="admin-toggle-pdf-report"
              type="checkbox"
              checked={settings.allowPdfReportExport}
              onChange={(e) => handleTogglePdfExport(e.target.checked)}
            />
            <div>
              <label className="field-label" htmlFor="admin-toggle-pdf-report">
                Allow Learners to Download Their Personal PDF Progress Report (Section 4)
              </label>
              <div className="field-hint">
                Uncheck this if you want to restrict even the marked progress summary PDF export
                and keep all results view-only on screen.
              </div>
            </div>
          </div>
        </div>

        {/* User Accounts Directory */}
        <div className="handbook-panel handbook-panel--red">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              marginBottom: '1rem',
              paddingBottom: '0.75rem',
              borderBottom: '1px solid var(--outline-variant)',
            }}
          >
            <h3 style={{ margin: 0, color: 'var(--primary)', fontWeight: 800 }}>
              User Accounts &amp; Learner Progress
            </h3>
            <button type="button" className="btn btn--secondary btn--sm" onClick={refreshUsers}>
              <RefreshCw size={15} aria-hidden="true" />
              Refresh List
            </button>
          </div>

          {actionNotice && (
            <div
              className={`inline-notice ${
                actionNotice.type === 'success'
                  ? 'inline-notice--success'
                  : 'inline-notice--error'
              }`}
              role="status"
              style={{ marginBottom: '1rem' }}
            >
              {actionNotice.text}
            </div>
          )}

          {users.length === 0 ? (
            <p className="field-hint">No user accounts found yet.</p>
          ) : (
            <div className="req-table-wrap" style={{ marginBottom: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Learner Details</th>
                    <th>Study Progress</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => {
                    const isSelf = user.id === currentUser.id;
                    const prog = user.progressSummary;
                    return (
                      <tr key={user.id}>
                        <td>
                          <strong>{user.username}</strong>
                          {isSelf && <div className="field-hint">(You)</div>}
                        </td>
                        <td>
                          <span
                            className={`status-pill ${
                              user.role === 'admin' ? 'status-pill--amber' : ''
                            }`}
                          >
                            {user.role}
                          </span>
                        </td>
                        <td>
                          <div>{user.fullName || '—'}</div>
                          <div className="field-hint">{user.collegeName}</div>
                        </td>
                        <td className="num-cell">
                          {prog ? (
                            <>
                              <div>
                                <strong>{prog.overallPct}%</strong> complete
                              </div>
                              <div className="field-hint">
                                Read {prog.readCount}/{prog.totalTopics} · MCQ {prog.correctMcq}/
                                {prog.totalMcq}
                              </div>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <span
                            className={`status-pill ${
                              user.active ? 'status-pill--done' : 'status-pill--red'
                            }`}
                          >
                            {user.active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td>
                          <div className="btn-row">
                            {user.role === 'learner' && (
                              <button
                                type="button"
                                className="btn btn--secondary btn--sm"
                                onClick={() => void handleCopyInviteLink(user.id, user.username)}
                              >
                                <Copy size={14} aria-hidden="true" />
                                Login Link
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn--secondary btn--sm"
                              onClick={() => {
                                setResetUserId(resetUserId === user.id ? null : user.id);
                                setResetPasswordValue('');
                              }}
                            >
                              <KeyRound size={14} aria-hidden="true" />
                              Password
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  type="button"
                                  className="btn btn--secondary btn--sm"
                                  onClick={() => void handleToggleActive(user)}
                                >
                                  {user.active ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--danger btn--sm"
                                  onClick={() => handleDeleteUser(user)}
                                >
                                  <Trash2 size={14} aria-hidden="true" />
                                  Delete
                                </button>
                              </>
                            )}
                          </div>

                          {resetUserId === user.id && (
                            <div
                              style={{
                                display: 'flex',
                                gap: '0.4rem',
                                marginTop: '0.5rem',
                                alignItems: 'center',
                              }}
                            >
                              <input
                                type="text"
                                className="text-input"
                                style={{ minHeight: '36px', padding: '0.35rem 0.5rem' }}
                                placeholder="New password"
                                value={resetPasswordValue}
                                onChange={(e) => setResetPasswordValue(e.target.value)}
                              />
                              <button
                                type="button"
                                className="btn btn--sm"
                                onClick={() => void handleSaveResetPassword(user)}
                              >
                                Save
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
