
/**
 * Consultas ao banco de dados relacionadas aos usuários.
 * Camada: repositório. Centraliza o acesso à tabela usuarios.
 */

const db = require('../database/db');

/**
 * Busca um usuário pelo endereço de e-mail.
 *
 * A consulta utiliza parâmetro SQL para impedir que dados recebidos
 * do usuário sejam interpretados como parte do comando SQL.
 *
 * @param {string} email - E-mail informado no login.
 * @returns {object|undefined} Dados do usuário ou undefined se não encontrado.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function buscarPorEmail(email) {
  return db.prepare(`
    SELECT id, nome, email, senha_hash, papel
    FROM usuarios
    WHERE email = ?
  `).get(email);
}

/**
 * Cadastra um novo usuário com papel OPERADOR.
 *
 * A senha recebida deve estar previamente criptografada pelo serviço.
 * A restrição UNIQUE da coluna email impede duplicidade, inclusive
 * quando duas requisições tentam cadastrar o mesmo endereço simultaneamente.
 *
 * @param {{nome: string, email: string, senhaHash: string}} dados
 * Nome, e-mail e hash da senha já validado pelo serviço.
 * @returns {{id: number, nome: string, email: string, papel: string}}
 * Identificação e dados públicos do usuário criado.
 * @throws {Error} SQLITE_CONSTRAINT_UNIQUE se o e-mail já estiver cadastrado.
 * @throws {Error} Outros erros inesperados do banco de dados.
 */
function criar(dados) {
  const resultado = db.prepare(`
    INSERT INTO usuarios (nome, email, senha_hash, papel)
    VALUES (?, ?, ?, ?)
  `).run(
    dados.nome,
    dados.email,
    dados.senhaHash,
    'OPERADOR'
  );

  return {
    id: Number(resultado.lastInsertRowid),
    nome: dados.nome,
    email: dados.email,
    papel: 'OPERADOR'
  };
}

module.exports = {
  buscarPorEmail,
  criar
};
