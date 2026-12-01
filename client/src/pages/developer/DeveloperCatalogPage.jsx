import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function DeveloperCatalogPage() {
  const { showToast } = useToast();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/books?limit=30')
      .then((d) => setBooks(d.books || []))
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 8 }}>Permitted Catalog Operations</h1>
      <p style={{ color: 'var(--text-secondary)', marginTop: 0, marginBottom: 18 }}>
        Available only when an Admin Developer grants the <code>books:manage</code> permission.
      </p>
      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Author</th>
                <th>Publisher</th>
                <th>Stock</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.title}</strong></td>
                  <td>{b.author}</td>
                  <td>{b.publisher}</td>
                  <td>{b.totalStock}</td>
                  <td><span className="badge badge-success">{b.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
