import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { apiRequest } from '../../api/http.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function TransferOwnershipPage() {
  const { reloadSession } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState([]);
  const [targetUserId, setTargetUserId] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [confirmationPhrase, setConfirmationPhrase] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest('/admin/developers')
      .then((d) => {
        const normalDevs = (d.developers || []).filter((dev) => dev.role === 'developer' && dev.status === 'active');
        setCandidates(normalDevs);
      })
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (confirmationPhrase !== 'TRANSFER ADMIN OWNERSHIP') {
      showToast('Please type the exact confirmation phrase.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/admin/transfer-ownership', {
        method: 'POST',
        body: {
          targetUserId: Number(targetUserId),
          currentPassword,
          confirmationPhrase,
        },
      });
      await reloadSession();
      showToast('Admin ownership transferred! You are now a Normal Developer.', 'info');
      navigate('/developer', { replace: true });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 580 }}>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 8 }}>Transfer Admin Ownership</h1>
      <p style={{ color: 'var(--text-secondary)', marginTop: 0, marginBottom: 20 }}>
        Transfers your Admin Developer role to an active Normal Developer inside an atomic database transaction. Your account becomes a Normal Developer, and the event is permanently recorded in the Admin Audit Log.
      </p>

      <div className="card panel" style={{ borderColor: 'var(--danger)' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', color: 'var(--danger)', marginBottom: 16 }}>
          <ShieldAlert size={22} />
          <strong>High-Privilege Action — Re-authentication Required</strong>
        </div>

        <form onSubmit={handleTransfer}>
          <div className="form-group">
            <label className="form-label">Select Target Active Developer</label>
            <select className="form-select" required value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)}>
              <option value="">-- Choose Developer --</option>
              {candidates.map((c) => (
                <option key={c.userId} value={c.userId}>
                  {c.fullName} ({c.email}) — {c.developerCode}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Re-enter Your Current Admin Password</label>
            <input type="password" className="form-input" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label">Type <code>TRANSFER ADMIN OWNERSHIP</code> to confirm</label>
            <input className="form-input" required value={confirmationPhrase} onChange={(e) => setConfirmationPhrase(e.target.value)} />
          </div>

          <button type="submit" className="btn btn-danger" disabled={submitting}>
            {submitting ? 'Transferring...' : 'Confirm Admin Ownership Transfer'}
          </button>
        </form>
      </div>
    </div>
  );
}
