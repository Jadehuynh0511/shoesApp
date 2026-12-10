-- Run against the existing ShoesApp database before enabling social login.
CREATE TABLE IF NOT EXISTS social_identities (
  provider ENUM('google', 'facebook') NOT NULL,
  provider_user_id VARCHAR(255) NOT NULL,
  user_id INT NOT NULL,
  PRIMARY KEY (provider, provider_user_id),
  KEY idx_social_identities_user (user_id),
  CONSTRAINT fk_social_identities_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
