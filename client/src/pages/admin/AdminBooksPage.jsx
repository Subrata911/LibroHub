import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/http.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AdminBooksPage() {
  const { showToast } = useToast();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryName, setCategoryName] = useState('');
  const [form, setForm] = useState({
    title: '',
    author: '',
    publisher: '',
    categoryId: '',
    description: '',
    language: 'English',
    pages: 320,
    format: 'paperback',
    isbn: '',
    sku: '',
    price: 499,
    discountPrice: '',
    stockQty: 25,
    isFeatured: true,
  });

  const load = useCallback(() => {
    Promise.all([apiRequest('/books?limit=50'), apiRequest('/books/categories')])
      .then(([b, c]) => {
        setBooks(b.books || []);
        setCategories(c.categories || []);
        if (!form.categoryId && c.categories?.length) {
          setForm((prev) => ({ ...prev, categoryId: String(c.categories[0].id) }));
        }
      })
      .catch((e) => showToast(e.message, 'error'));
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/books/categories', { method: 'POST', body: { name: categoryName } });
      setCategoryName('');
      showToast('Category added!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateBook = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/books', {
        method: 'POST',
        body: {
          ...form,
          categoryId: Number(form.categoryId),
          pages: Number(form.pages),
          price: Number(form.price),
          discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
          stockQty: Number(form.stockQty),
        },
      });
      showToast('Book and initial edition created!', 'success');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleArchive = async (bookId) => {
    try {
      await apiRequest(`/books/${bookId}`, { method: 'DELETE' });
      showToast('Book archived.', 'info');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 18 }}>Books, Categories &amp; Inventory</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18, marginBottom: 24 }}>
        <div className="card panel">
          <h3 style={{ marginTop: 0 }}>Add Category</h3>
          <form onSubmit={handleCreateCategory} style={{ display: 'flex', gap: 8 }}>
            <input className="form-input" required placeholder="Category name" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
            <button type="submit" className="btn btn-secondary btn-sm">Add</button>
          </form>
        </div>

        <div className="card panel">
          <h3 style={{ marginTop: 0 }}>Add New Book &amp; Edition</h3>
          <form onSubmit={handleCreateBook} style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="form-input" required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <input className="form-input" required placeholder="Author" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
              <input className="form-input" required placeholder="Publisher" value={form.publisher} onChange={(e) => setForm({ ...form, publisher: e.target.value })} />
              <select className="form-select" required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Category...</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input className="form-input" required placeholder="ISBN" value={form.isbn} onChange={(e) => setForm({ ...form, isbn: e.target.value })} />
              <input className="form-input" required placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              <input type="number" className="form-input" required placeholder="Price ₹" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              <input type="number" className="form-input" required placeholder="Stock Qty" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
            </div>
            <textarea className="form-textarea" required rows={2} placeholder="Book description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <button type="submit" className="btn btn-primary btn-sm">Create Book</button>
          </form>
        </div>
      </div>

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Author</th>
              <th>Category</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.id}>
                <td><strong>{b.title}</strong></td>
                <td>{b.author}</td>
                <td>{b.categoryName}</td>
                <td>{b.totalStock}</td>
                <td><span className="badge badge-success">{b.status}</span></td>
                <td>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => handleArchive(b.id)}>Archive</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
