-- Development/Testing Sample Catalog Data ONLY
USE online_book_shop;

INSERT IGNORE INTO book_categories (id, name, slug) VALUES
  (1, 'Computer Science & Engineering', 'computer-science-engineering'),
  (2, 'Fiction & Literature', 'fiction-literature'),
  (3, 'Business & Economics', 'business-economics'),
  (4, 'Science & Mathematics', 'science-mathematics');

INSERT INTO books (id, category_id, title, slug, author, publisher, description, language, pages, publication_date, cover_url, is_featured, is_trending, sales_count, avg_rating, review_count, status)
VALUES
  (1, 1, 'Clean Software Architecture', 'clean-software-architecture', 'Robert C. Martin', 'Pearson', 'A practical guide to software structure, modular boundaries, and maintainable systems.', 'English', 432, '2024-02-15', '/uploads/covers/clean-software-architecture.jpg', TRUE, TRUE, 145, 4.80, 12, 'active'),
  (2, 1, 'Designing Data-Intensive Applications', 'designing-data-intensive-applications', 'Martin Kleppmann', 'OReilly Media', 'Deep dive into reliable, scalable, and maintainable distributed data systems.', 'English', 616, '2023-11-10', '/uploads/covers/designing-data-intensive-applications.jpg', TRUE, TRUE, 210, 4.90, 24, 'active'),
  (3, 2, 'The Midnight Library', 'the-midnight-library', 'Matt Haig', 'Penguin Books', 'Between life and death there is a library of infinite possibilities and second chances.', 'English', 304, '2022-05-20', '/uploads/covers/the-midnight-library.jpg', TRUE, FALSE, 98, 4.50, 9, 'active'),
  (4, 3, 'The Psychology of Money', 'the-psychology-of-money', 'Morgan Housel', 'Jaico Publishing', 'Timeless lessons on wealth, greed, and happiness through behavioral finance.', 'English', 252, '2023-08-01', '/uploads/covers/the-psychology-of-money.jpg', FALSE, TRUE, 320, 4.75, 31, 'active')
ON DUPLICATE KEY UPDATE cover_url = VALUES(cover_url);

INSERT IGNORE INTO book_editions (id, book_id, format, isbn, sku, price, discount_price, tax_rate, max_per_order)
VALUES
  (1, 1, 'paperback', '9780134494166', 'CSA-PB-001', 699.00, 549.00, 5.00, 5),
  (2, 1, 'hardcover', '9780134494167', 'CSA-HC-001', 999.00, 849.00, 5.00, 5),
  (3, 2, 'paperback', '9781449373320', 'DDIA-PB-002', 899.00, 749.00, 5.00, 5),
  (4, 2, 'ebook', '9781449373321', 'DDIA-EB-002', 499.00, NULL, 18.00, 1),
  (5, 3, 'paperback', '9781786892737', 'ML-PB-003', 399.00, 299.00, 5.00, 10),
  (6, 4, 'paperback', '9789390166268', 'POM-PB-004', 399.00, 279.00, 5.00, 10);

INSERT IGNORE INTO inventory (edition_id, available_qty, reserved_qty, low_stock_threshold)
VALUES
  (1, 40, 0, 5),
  (2, 15, 0, 3),
  (3, 35, 0, 5),
  (4, 999, 0, 10),
  (5, 50, 0, 5),
  (6, 75, 0, 10);
