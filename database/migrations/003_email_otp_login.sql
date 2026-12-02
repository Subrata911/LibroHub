USE online_book_shop;

-- Support Gmail OTP login and remove WhatsApp OTP channel
UPDATE otp_verifications SET channel = 'email' WHERE channel <> 'email';

ALTER TABLE otp_verifications
  MODIFY COLUMN channel ENUM('email') NOT NULL DEFAULT 'email',
  MODIFY COLUMN purpose ENUM('register', 'login', 'reset_password', 'admin_reauth') NOT NULL;
