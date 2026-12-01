import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function DeveloperTasksPage() {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/developers/tasks')
      .then((d) => setTasks(d.tasks || []))
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 18 }}>Assigned Tasks &amp; System Info</h1>
      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : !tasks.length ? (
        <div className="card empty-state">
          <h3>No assigned tasks</h3>
          <p>Tasks or operational alerts assigned to your developer profile will appear here.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {tasks.map((t) => (
            <div key={t.id} className="card panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{t.title}</strong>
                <span className="badge badge-dev">{t.status}</span>
              </div>
              <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{t.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
