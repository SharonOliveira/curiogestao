/**
 * Abre o banco SQLite e cria o esquema relacional da aplicação.
 * Camada: dados/infraestrutura. As restrições do banco protegem regras mesmo em acessos simultâneos.
 */
const Database = require('better-sqlite3');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../config/env');

const dbPath = path.resolve(config.dbFile);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  senha_hash TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('ADMIN', 'OPERADOR')),
  criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS aves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  -- UNIQUE impede duas aves de compartilharem a mesma anilha, mesmo em cadastros simultâneos.
  anilha TEXT NOT NULL UNIQUE,
  tipo_anilha TEXT NOT NULL CHECK (tipo_anilha IN ('IBAMA', 'PERSONALIZADA')),
  apelido TEXT,
  nome_cientifico TEXT NOT NULL DEFAULT 'Sporophila angolensis',
  sexo TEXT NOT NULL CHECK (sexo IN ('MACHO', 'FEMEA', 'NAO_INFORMADO')),
  data_nascimento TEXT,
  origem TEXT NOT NULL CHECK (origem IN ('CRIATORIO', 'TERCEIROS', 'DESCONHECIDA')),
  ctf TEXT,
  pai_id INTEGER REFERENCES aves(id) ON DELETE RESTRICT,
  mae_id INTEGER REFERENCES aves(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO', 'TRANSFERIDO', 'FALECIDO', 'FUGIU')),
  pertence_plantel INTEGER NOT NULL DEFAULT 1 CHECK (pertence_plantel IN (0,1)),
  observacoes TEXT,
  criado_por INTEGER REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (pai_id IS NULL OR pai_id <> id),
  CHECK (mae_id IS NULL OR mae_id <> id),
  CHECK (pai_id IS NULL OR mae_id IS NULL OR pai_id <> mae_id)
);

CREATE TABLE IF NOT EXISTS reproducoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  macho_id INTEGER NOT NULL REFERENCES aves(id) ON DELETE RESTRICT,
  femea_id INTEGER NOT NULL REFERENCES aves(id) ON DELETE RESTRICT,
  data_cruzamento TEXT NOT NULL,
  data_nascimento TEXT,
  temporada INTEGER NOT NULL,
  observacoes TEXT,
  criado_por INTEGER REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (macho_id <> femea_id)
);

CREATE TABLE IF NOT EXISTS filhotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reproducao_id INTEGER NOT NULL REFERENCES reproducoes(id) ON DELETE CASCADE,
  ave_id INTEGER NOT NULL UNIQUE REFERENCES aves(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS movimentacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ave_id INTEGER NOT NULL REFERENCES aves(id) ON DELETE RESTRICT,
  tipo TEXT NOT NULL CHECK (tipo IN ('TRANSFERENCIA', 'FALECIMENTO', 'FUGA')),
  data_evento TEXT NOT NULL,
  observacoes TEXT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_aves_status ON aves(status);
CREATE INDEX IF NOT EXISTS idx_aves_pai ON aves(pai_id);
CREATE INDEX IF NOT EXISTS idx_aves_mae ON aves(mae_id);
CREATE INDEX IF NOT EXISTS idx_reproducoes_temporada ON reproducoes(temporada);
`);

module.exports = db;
