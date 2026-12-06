/**
 * Persistência do histórico de movimentações das aves.
 * Camada: repositório. Centraliza as consultas à tabela movimentacoes.
 *
 * As consultas SQL utilizam parâmetros para evitar que dados recebidos
 * sejam interpretados como parte dos comandos SQL.
 */
const db = require('../database/db');

/**
 * Lista o histórico de movimentações com os dados relacionados.
 *
 * Utiliza JOIN para recuperar o nome e a anilha da ave, além do nome
 * do usuário responsável pelo registro.
 *
 * @returns {Array<object>} Movimentações com identificação da ave e responsável.
 * @throws {Error} Erros inesperados durante a consulta ao banco de dados.
 */
function listar() {
  return db.prepare(`
    SELECT
      mo.*,
      a.nome AS nome_ave,
      a.anilha,
      u.nome AS responsavel
    FROM movimentacoes mo
    JOIN aves a ON a.id = mo.ave_id
    JOIN usuarios u ON u.id = mo.usuario_id
    ORDER BY mo.data_evento DESC
  `).all();
}

/**
 * Registra uma movimentação no histórico de uma ave.
 *
 * A atualização da situação da ave é responsabilidade do serviço,
 * que executa esta gravação e a atualização dentro de uma transação.
 *
 * @param {object} d - Dados da movimentação.
 * @param {number} d.ave_id - Identificador da ave movimentada.
 * @param {string} d.tipo - Tipo da movimentação.
 * @param {string} d.data_evento - Data do evento no formato AAAA-MM-DD.
 * @param {string|null} d.observacoes - Observações opcionais.
 * @param {number} d.usuario_id - Identificador do usuário responsável.
 * @returns {void} Não retorna dados após a gravação.
 * @throws {Error} Erros inesperados ou restrições do banco de dados.
 */
function criar(d) {
  db.prepare(`
    INSERT INTO movimentacoes (
      ave_id,
      tipo,
      data_evento,
      observacoes,
      usuario_id
    )
    VALUES (
      @ave_id,
      @tipo,
      @data_evento,
      @observacoes,
      @usuario_id
    )
  `).run(d);
}

module.exports = { listar, criar };
