-- Kapasitas kursi tiap rombel (NULL bila belum diisi; tidak ada default).
ALTER TABLE classes ADD COLUMN capacity INT NULL AFTER grade;