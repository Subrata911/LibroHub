import { ManageBooksPanel } from '../../components/ManageBooksPanel.jsx';

export function DeveloperCatalogPage() {
  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.8rem', marginBottom: 8 }}>
        Permitted Catalog &amp; Book Photo Management
      </h1>
      <p style={{ color: 'var(--text-secondary)', marginTop: 0, marginBottom: 18 }}>
        Add new books, editions, cover photos, and extra gallery photos when granted the <code>books:manage</code> permission.
      </p>
      <ManageBooksPanel allowCategoryCreate={false} allowArchive={false} />
    </div>
  );
}
