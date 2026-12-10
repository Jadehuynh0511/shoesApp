-- Run once in the db_app database with a MySQL account that can CREATE tables.
-- Existing products remain visible and keep their current unlimited stock behavior.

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
