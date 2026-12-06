/**
 * Configuração central das variáveis de ambiente.
 * Camada: configuração. Mantém segredos e parâmetros fora do código-fonte.
 */
require('dotenv').config();

const config = {
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'desenvolvimento-troque-esta-chave',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  dbFile: process.env.DB_FILE || './data/curiogestao.db',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000'
};

if (process.env.NODE_ENV === 'production' && (config.jwtSecret === 'desenvolvimento-troque-esta-chave' || config.jwtSecret.length < 32)) {
  throw new Error('Defina JWT_SECRET com pelo menos 32 caracteres no ambiente de produção.');
}

module.exports = config;
