-- Run once after backing up db_app. This avoids floating-point errors for money.
ALTER TABLE product
  MODIFY price DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE bill
  MODIFY total DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE bill_detail
  MODIFY quantity INT UNSIGNED NOT NULL DEFAULT 1,
  MODIFY price DECIMAL(12, 2) NOT NULL DEFAULT 0;
