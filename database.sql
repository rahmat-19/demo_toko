CREATE DATABASE IF NOT EXISTS demo_toko CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE demo_toko;
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS sale_details; DROP TABLE IF EXISTS sales; DROP TABLE IF EXISTS products; DROP TABLE IF EXISTS customers; DROP TABLE IF EXISTS categories;
SET FOREIGN_KEY_CHECKS=1;
CREATE TABLE categories(id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,name VARCHAR(100) NOT NULL) ENGINE=InnoDB;
CREATE TABLE customers(id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,customer_code VARCHAR(30) NOT NULL UNIQUE,name VARCHAR(150) NOT NULL,email VARCHAR(150),city VARCHAR(100),created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,INDEX idx_customer_name(name)) ENGINE=InnoDB;
CREATE TABLE products(id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,sku VARCHAR(40) NOT NULL UNIQUE,name VARCHAR(180) NOT NULL,category_id INT UNSIGNED,price DECIMAL(14,2) NOT NULL DEFAULT 0,stock INT NOT NULL DEFAULT 0,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,INDEX idx_product_name(name),INDEX idx_product_category(category_id),CONSTRAINT fk_product_category FOREIGN KEY(category_id) REFERENCES categories(id)) ENGINE=InnoDB;
CREATE TABLE sales(id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,customer_id BIGINT UNSIGNED NULL,total_amount DECIMAL(14,2) NOT NULL DEFAULT 0,status ENUM('Selesai','Pending','Batal') NOT NULL DEFAULT 'Selesai',created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,INDEX idx_sales_created(created_at),INDEX idx_sales_customer(customer_id),CONSTRAINT fk_sales_customer FOREIGN KEY(customer_id) REFERENCES customers(id)) ENGINE=InnoDB;
CREATE TABLE sale_details(id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,sale_id BIGINT UNSIGNED NOT NULL,product_id BIGINT UNSIGNED NOT NULL,qty INT NOT NULL,price DECIMAL(14,2) NOT NULL,subtotal DECIMAL(14,2) NOT NULL,INDEX idx_detail_sale(sale_id),INDEX idx_detail_product(product_id),CONSTRAINT fk_detail_sale FOREIGN KEY(sale_id) REFERENCES sales(id),CONSTRAINT fk_detail_product FOREIGN KEY(product_id) REFERENCES products(id)) ENGINE=InnoDB;
INSERT INTO categories(name) VALUES
('Elektronik'),('Makanan'),('Minuman'),('Alat Tulis'),('Rumah Tangga'),
('Pakaian'),('Kesehatan'),('Kecantikan'),('Olahraga'),('Otomotif'),
('Buku'),('Mainan'),('Perlengkapan Bayi'),('Komputer'),('Aksesori'),
('Dapur'),('Kebun'),('Perkakas'),('Furnitur'),('Hobi'),
('Musik'),('Fotografi'),('Perjalanan'),('Hewan Peliharaan'),('Sepatu'),
('Tas'),('Jam Tangan'),('Perhiasan'),('Perlengkapan Kantor'),('Lainnya');
INSERT INTO customers(customer_code,name,email,city) VALUES('CUST001','Andi Saputra','andi@example.test','Tangerang Selatan'),('CUST002','Budi Santoso','budi@example.test','Jakarta'),('CUST003','Citra Lestari','citra@example.test','Depok'),('CUST004','Dewi Anggraini','dewi@example.test','Bogor'),('CUST005','Eko Prasetyo','eko@example.test','Tangerang');
INSERT INTO products(sku,name,category_id,price,stock) VALUES('PRD001','Mouse Wireless',1,125000,50),('PRD002','Keyboard USB',1,175000,35),('PRD003','Flashdisk 32GB',1,65000,80),('PRD004','Buku Tulis',4,8000,200),('PRD005','Pulpen Gel',4,6000,300),('PRD006','Kopi Arabika 200g',2,55000,40),('PRD007','Teh Melati',3,18000,75),('PRD008','Air Mineral 1L',3,7000,120),('PRD009','Kotak Makan',5,35000,45),('PRD010','Lampu LED',5,42000,60);
