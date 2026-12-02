import { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../api/http.js';
import { useToast } from '../context/ToastContext.jsx';

export function ManageBooksPanel({ allowCategoryCreate = false, allowArchive = false }) {
  const { showToast } = useToast();
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryName, setCategoryName] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    author: '',
    publisher: '',
    categoryId: '',
    description: '',
    language: 'English',
    pages: 320,
    format: 'paperback',
    price: 499,
    discountPrice: '',
    stockQty: 25,
    isFeatured: true,
  });

  const [coverFile, setCoverFile] = useState(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');
  const [extraPhotoFiles, setExtraPhotoFiles] = useState([]);
  const [extraPhotoPreviewUrls, setExtraPhotoPreviewUrls] = useState([]);

  // Modal/inline uploader for existing books
  const [photoTargetBook, setPhotoTargetBook] = useState(null);
  const [existingCoverFile, setExistingCoverFile] = useState(null);
  const [existingExtraFiles, setExistingExtraFiles] = useState([]);
  const [uploadingExisting, setUploadingExisting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([apiRequest('/books?limit=50'), apiRequest('/books/categories')])
      .then(([b, c]) => {
        setBooks(b.books || []);
        setCategories(c.categories || []);
        setForm((prev) => ({
          ...prev,
          categoryId: prev.categoryId || (c.categories?.[0] ? String(c.categories[0].id) : ''),
        }));
      })
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCoverPick = (e) => {
    const file = e.target.files?.[0] || null;
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    setCoverFile(file);
    setCoverPreviewUrl(file ? URL.createObjectURL(file) : '');
  };

  const handleExtraPhotosPick = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    extraPhotoPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
    setExtraPhotoFiles(files);
    setExtraPhotoPreviewUrls(files.map((f) => URL.createObjectURL(f)));
  };

  const removePickedExtraPhoto = (idx) => {
    URL.revokeObjectURL(extraPhotoPreviewUrls[idx]);
    setExtraPhotoFiles((prev) => prev.filter((_, i) => i !== idx));
    setExtraPhotoPreviewUrls((prev) => prev.filter((_, i) => i !== idx));
  };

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

  const uploadBookPhotos = async (bookId, cover, extras) => {
    if (cover) {
      const fd = new FormData();
      fd.append('cover', cover);
      await apiRequest(`/books/${bookId}/cover`, { method: 'POST', body: fd });
    }
    if (extras && extras.length > 0) {
      const fd = new FormData();
      extras.forEach((file) => fd.append('photos', file));
      await apiRequest(`/books/${bookId}/photos`, { method: 'POST', body: fd });
    }
  };

  const handleCreateBook = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await apiRequest('/books', {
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

      await uploadBookPhotos(created.bookId, coverFile, extraPhotoFiles);

      showToast('Book, edition, and photos saved!', 'success');
      setForm((prev) => ({
        ...prev,
        title: '',
        author: '',
        publisher: '',
        description: '',
      }));
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
      extraPhotoPreviewUrls.forEach((u) => URL.revokeObjectURL(u));
      setCoverFile(null);
      setCoverPreviewUrl('');
      setExtraPhotoFiles([]);
      setExtraPhotoPreviewUrls([]);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExistingPhotoUpload = async (e) => {
    e.preventDefault();
    if (!photoTargetBook) return;
    if (!existingCoverFile && existingExtraFiles.length === 0) {
      showToast('Select a cover photo or extra book photos first.', 'error');
      return;
    }
    setUploadingExisting(true);
    try {
      await uploadBookPhotos(photoTargetBook.id, existingCoverFile, existingExtraFiles);
      showToast(`Photos uploaded for "${photoTargetBook.title}"!`, 'success');
      setPhotoTargetBook(null);
      setExistingCoverFile(null);
      setExistingExtraFiles([]);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingExisting(false);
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 18, marginBottom: 24, alignItems: 'start' }}>
        {allowCategoryCreate && (
          <div className="card panel">
            <h3 style={{ marginTop: 0 }}>Add Category</h3>
            <form onSubmit={handleCreateCategory} style={{ display: 'flex', gap: 8 }}>
              <input className="form-input" required placeholder="Category name" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
              <button type="submit" className="btn btn-secondary btn-sm">Add</button>
            </form>
          </div>
        )}

        <div className="card panel" style={{ gridColumn: allowCategoryCreate ? 'auto' : '1 / -1' }}>
          <h3 style={{ marginTop: 0 }}>Add New Book &amp; Edition</h3>
          <form onSubmit={handleCreateBook} style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="form-input" required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <input className="form-input" required placeholder="Author" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
              <input className="form-input" required placeholder="Publisher" value={form.publisher} onChange={(e) => setForm({ ...form, publisher: e.target.value })} />
              <select className="form-select" required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Category...</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className="form-select" value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
                <option value="paperback">Paperback</option>
                <option value="hardcover">Hardcover</option>
                <option value="ebook">E-Book</option>
              </select>
              <input type="number" className="form-input" required placeholder="Price ₹" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              <input type="number" className="form-input" placeholder="Discount Price ₹ (optional)" value={form.discountPrice} onChange={(e) => setForm({ ...form, discountPrice: e.target.value })} />
              <input type="number" className="form-input" required placeholder="Stock Qty" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
            </div>

            <textarea className="form-textarea" required rows={2} placeholder="Book description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />

            {/* Book Cover Photo & Multiple Book Photos */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: 12, background: 'var(--bg-subtle)', borderRadius: 10 }}>
              <div>
                <label className="form-label" htmlFor="book-cover-upload" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ImagePlus size={15} /> Book Cover Photo
                </label>
                <input
                  id="book-cover-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="form-input"
                  style={{ padding: 6, fontSize: '0.82rem' }}
                  onChange={handleCoverPick}
                />
                {coverPreviewUrl && (
                  <img
                    src={coverPreviewUrl}
                    alt="Selected cover preview"
                    style={{ marginTop: 8, width: 68, height: 90, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-color)' }}
                  />
                )}
              </div>

              <div>
                <label className="form-label" htmlFor="book-extra-photos-upload" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Upload size={15} /> Extra Book Photos (up to 6)
                </label>
                <input
                  id="book-extra-photos-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="form-input"
                  style={{ padding: 6, fontSize: '0.82rem' }}
                  onChange={handleExtraPhotosPick}
                />
                {extraPhotoPreviewUrls.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                    {extraPhotoPreviewUrls.map((url, idx) => (
                      <div key={url} style={{ position: 'relative' }}>
                        <img
                          src={url}
                          alt={`Extra ${idx + 1}`}
                          style={{ width: 52, height: 68, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-color)' }}
                        />
                        <button
                          type="button"
                          onClick={() => removePickedExtraPhoto(idx)}
                          aria-label="Remove photo"
                          style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            border: 'none',
                            background: 'var(--danger)',
                            color: '#fff',
                            fontSize: '0.7rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? 'Saving Book & Photos...' : 'Create Book'}
            </button>
          </form>
        </div>
      </div>

      {photoTargetBook && (
        <div className="card panel" style={{ marginBottom: 20, borderColor: 'var(--accent-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>Upload Photos for “{photoTargetBook.title}”</h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setPhotoTargetBook(null)}>
              Close
            </button>
          </div>
          <form onSubmit={handleExistingPhotoUpload} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 12, alignItems: 'end' }}>
            <div>
              <label className="form-label">Replace / Set Cover Photo</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="form-input"
                onChange={(e) => setExistingCoverFile(e.target.files?.[0] || null)}
              />
            </div>
            <div>
              <label className="form-label">Add Gallery Photos (Multiple)</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="form-input"
                onChange={(e) => setExistingExtraFiles(Array.from(e.target.files || []).slice(0, 6))}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={uploadingExisting}>
              {uploadingExisting ? 'Uploading...' : 'Upload Photos'}
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /></div>
      ) : (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Photo</th>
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
                  <td>
                    {b.coverUrl ? (
                      <img src={b.coverUrl} alt={b.title} style={{ width: 40, height: 54, objectFit: 'cover', borderRadius: 6 }} />
                    ) : (
                      <div style={{ width: 40, height: 54, borderRadius: 6, background: 'var(--bg-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        No img
                      </div>
                    )}
                  </td>
                  <td><strong>{b.title}</strong></td>
                  <td>{b.author}</td>
                  <td>{b.categoryName}</td>
                  <td>{b.totalStock}</td>
                  <td><span className="badge badge-success">{b.status}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setPhotoTargetBook(b)}>
                        <ImagePlus size={14} /> Photos
                      </button>
                      {allowArchive && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleArchive(b.id)}>
                          Archive
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
