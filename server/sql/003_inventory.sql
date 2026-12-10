-- Run once with a MySQL account allowed to create tables in the app database.
-- Select the target database before importing this file.
CREATE TABLE IF NOT EXISTS product_archive (
  product_id INT NOT NULL PRIMARY KEY,
  archived_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_product_archive_product FOREIGN KEY (product_id)
    REFERENCES product (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS product_stock (
  product_id INT NOT NULL,
  size VARCHAR(20) NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, size),
  CONSTRAINT fk_product_stock_product FOREIGN KEY (product_id)
    REFERENCES product (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Then run npm run db:setup to initialize untracked products to 10 per size.
