CREATE TABLE IF NOT EXISTS import_transformation_recipes (
  school_id VARCHAR(32) NOT NULL,
  id VARCHAR(36) NOT NULL,
  channel_name VARCHAR(60) NOT NULL,
  name VARCHAR(100) NOT NULL,
  rules_json JSON NOT NULL,
  created_by VARCHAR(190) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  PRIMARY KEY (school_id, id),
  UNIQUE KEY uq_import_recipe_name (school_id, channel_name, name),
  KEY idx_import_recipe_channel (school_id, channel_name, name),
  CONSTRAINT fk_import_recipe_school FOREIGN KEY (school_id) REFERENCES schools(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
