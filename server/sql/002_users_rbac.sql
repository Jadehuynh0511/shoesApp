-- One-time migration for an existing ShoesApp database when the app's DB user
-- cannot ALTER users. Run as a MySQL account with ALTER privilege after checking
-- that users.email and users.password contain no NULL values.
-- Fresh installations already have these columns in server/database.sql.

ALTER TABLE `users`
  ADD COLUMN `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  ADD COLUMN `session_version` INT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  MODIFY COLUMN `email` VARCHAR(255) NOT NULL,
  MODIFY COLUMN `password` VARCHAR(255) NOT NULL,
  ADD KEY `idx_users_role_active` (`role`, `is_active`);
