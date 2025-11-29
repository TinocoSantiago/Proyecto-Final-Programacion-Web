-- Migration: add imagen column to productos table
-- Run using your MySQL client if you don't use a migration tool
ALTER TABLE productos
  ADD COLUMN imagen TEXT;
