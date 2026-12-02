import { ManageBooksPanel } from '../../components/ManageBooksPanel.jsx';

export function AdminBooksPage() {
  return (
    <div>
      <h1 className="heading-display" style={{ fontSize: '1.85rem', marginBottom: 18 }}>
        Books, Categories, Photos &amp; Inventory
      </h1>
      <ManageBooksPanel allowCategoryCreate allowArchive />
    </div>
  );
}
