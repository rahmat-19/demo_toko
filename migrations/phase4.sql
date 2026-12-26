ALTER TABLE products ADD INDEX idx_product_search (id DESC, name, sku);
ALTER TABLE sales
  ADD COLUMN sale_day DATE GENERATED ALWAYS AS (DATE(created_at)) STORED,
  ADD INDEX idx_sales_status_day_amount (status, sale_day DESC, total_amount);
ALTER TABLE sale_details ADD INDEX idx_details_product_totals (product_id, qty, subtotal);

CREATE TABLE category_cache_revision (
  id TINYINT PRIMARY KEY,
  revision CHAR(36) NOT NULL
) ENGINE=InnoDB;
INSERT INTO category_cache_revision VALUES (1, UUID());
CREATE TRIGGER categories_cache_insert AFTER INSERT ON categories
  FOR EACH ROW UPDATE category_cache_revision SET revision=UUID() WHERE id=1;
CREATE TRIGGER categories_cache_update AFTER UPDATE ON categories
  FOR EACH ROW UPDATE category_cache_revision SET revision=UUID() WHERE id=1;
CREATE TRIGGER categories_cache_delete AFTER DELETE ON categories
  FOR EACH ROW UPDATE category_cache_revision SET revision=UUID() WHERE id=1;
