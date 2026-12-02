USE online_book_shop;

-- Allow Google Sign-In customers to be created before adding a phone number
ALTER TABLE users
  MODIFY COLUMN phone VARCHAR(24) NULL UNIQUE;
