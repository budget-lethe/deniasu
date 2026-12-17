-- Database schema used by the server.
-- Run once:  mysql -u <user> -p < config/schema.sql

CREATE DATABASE IF NOT EXISTS `deniasu` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `deniasu`;

SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------
-- USERS (authentication & identity)
-- -----------------------------------------------------
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(32) NOT NULL,
  `username_safe` VARCHAR(32) NOT NULL,    -- lowercase username, used for lookups
  `password_hash` VARCHAR(60) NOT NULL,    -- bcrypt of the MD5 hash the osu! client sends
  `email` VARCHAR(254) NOT NULL,
  `country` CHAR(2) NOT NULL DEFAULT 'XX', -- two-letter ISO country code for client flags
  `privileges` INT NOT NULL DEFAULT 1,     -- bit flags: 1 = normal, 4 = supporter
  PRIMARY KEY (`id`),
  UNIQUE KEY `username_uq` (`username_safe`),
  UNIQUE KEY `email_uq` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------------
-- USER STATS (one row per user and mode)
-- Modes: 0 = osu!, 1 = Taiko, 2 = Catch the Beat, 3 = osu!mania
-- -----------------------------------------------------
DROP TABLE IF EXISTS `user_stats`;
CREATE TABLE `user_stats` (
  `user_id` INT NOT NULL,
  `mode` TINYINT NOT NULL,
  `pp` INT UNSIGNED NOT NULL DEFAULT 0,
  `ranked_score` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `total_score` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `playcount` INT UNSIGNED NOT NULL DEFAULT 0,
  `acc` FLOAT(5,3) NOT NULL DEFAULT 0.000,
  PRIMARY KEY (`user_id`, `mode`),
  CONSTRAINT `fk_stats_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------------
-- SCORES (leaderboard records)
-- -----------------------------------------------------
DROP TABLE IF EXISTS `scores`;
CREATE TABLE `scores` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `map_md5` CHAR(32) NOT NULL,
  `score` INT UNSIGNED NOT NULL,
  `max_combo` INT UNSIGNED NOT NULL,
  `mods` INT NOT NULL DEFAULT 0,          -- bit flags (HD, HR, DT, ...)
  `n_300` INT UNSIGNED NOT NULL DEFAULT 0,
  `n_100` INT UNSIGNED NOT NULL DEFAULT 0,
  `n_50` INT UNSIGNED NOT NULL DEFAULT 0,
  `n_katu` INT UNSIGNED NOT NULL DEFAULT 0,
  `n_geki` INT UNSIGNED NOT NULL DEFAULT 0,
  `n_miss` INT UNSIGNED NOT NULL DEFAULT 0,
  `perfect` TINYINT NOT NULL DEFAULT 0,   -- 1 = full combo
  `acc` FLOAT NOT NULL,                   -- 0..1
  `mode` TINYINT NOT NULL,                -- 0-3
  `status` TINYINT NOT NULL,              -- beatmap ranked status at submit time (see beatmapStatus.js)
  `submit_time` VARCHAR(16) NOT NULL,     -- client timestamp, yyMMddHHmmss
  `has_replay` TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `map_md5_idx` (`map_md5`),
  KEY `user_map_idx` (`user_id`, `map_md5`),
  CONSTRAINT `fk_scores_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------
-- Create the stats rows for all 4 modes when a user registers
-- -----------------------------------------------------
DROP TRIGGER IF EXISTS `init_user_stats_after_register`;

DELIMITER $$
CREATE TRIGGER `init_user_stats_after_register`
AFTER INSERT ON `users`
FOR EACH ROW
BEGIN
    INSERT INTO `user_stats` (`user_id`, `mode`) VALUES
        (NEW.id, 0), (NEW.id, 1), (NEW.id, 2), (NEW.id, 3);
END$$
DELIMITER ;
