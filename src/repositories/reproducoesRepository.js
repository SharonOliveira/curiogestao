/**
 * Consultas SQL parametrizadas de cruzamentos e filhotes.
 * Camada: repositório. Centraliza o acesso às tabelas reproducoes e filhotes.
 *
 * JOINs relacionam os cruzamentos às aves participantes e as agregações
 * permitem consultar a quantidade de filhotes vinculados.
 */
const db = require('../database/db');

/**
 * Lista os cruzamentos visíveis para o usuário autenticado.
 *
 * Administradores consultam todos os registros. Operadores consultam
 * os cruzamentos públicos e aqueles cadastrados por eles próprios.
 *
 * Utiliza JOIN para recuperar os nomes do macho e da fêmea e COUNT
 * para calcular a quantidade de filhotes vinculados a cada cruzamento.
 *
 * @param {object} usuario - Usuário autenticado.
 * @returns {Array<object>} Cruzamentos com nomes do casal e total de filhotes.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function listar(usuario) {
  const admin = db.prepare(`
    SELECT
      r.*,
      m.nome AS nome_macho,
      f.nome AS nome_femea,
      COUNT(fi.id) AS total_filhotes
    FROM reproducoes r
    JOIN aves m ON m.id = r.macho_id
    JOIN aves f ON f.id = r.femea_id
    LEFT JOIN filhotes fi ON fi.reproducao_id = r.id
    GROUP BY r.id
    ORDER BY r.data_cruzamento DESC
  `);

  const operador = db.prepare(`
    SELECT
      r.*,
      m.nome AS nome_macho,
      f.nome AS nome_femea,
      COUNT(fi.id) AS total_filhotes
    FROM reproducoes r
    JOIN aves m ON m.id = r.macho_id
    JOIN aves f ON f.id = r.femea_id
    LEFT JOIN filhotes fi ON fi.reproducao_id = r.id
    WHERE r.criado_por IS NULL OR r.criado_por = ?
    GROUP BY r.id
    ORDER BY r.data_cruzamento DESC
  `);

  return usuario.papel === 'ADMIN'
    ? admin.all()
    : operador.all(usuario.id);
}

/**
 * Busca um registro de reprodução pelo identificador.
 *
 * @param {number} id - Identificador do cruzamento.
 * @returns {object|undefined} Cruzamento encontrado ou undefined se não existir.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function buscar(id) {
  return db.prepare(
    'SELECT * FROM reproducoes WHERE id = ?'
  ).get(id);
}

/**
 * Registra um novo cruzamento no banco de dados.
 *
 * O responsável pelo registro é recebido separadamente dos dados
 * informados, permitindo associar o cruzamento ao usuário autenticado.
 *
 * @param {object} d - Dados validados do cruzamento.
 * @param {number} usuarioId - Identificador do usuário autenticado.
 * @returns {object} Cruzamento inserido.
 * @throws {Error} Erros inesperados ou violações de restrições do banco.
 */
function criar(d, usuarioId) {
  const r = db.prepare(`
    INSERT INTO reproducoes (
      macho_id,
      femea_id,
      data_cruzamento,
      data_nascimento,
      temporada,
      observacoes,
      criado_por
    )
    VALUES (
      @macho_id,
      @femea_id,
      @data_cruzamento,
      @data_nascimento,
      @temporada,
      @observacoes,
      @criado_por
    )
  `).run({
    ...d,
    criado_por: usuarioId
  });

  return buscar(Number(r.lastInsertRowid));
}

/**
 * Atualiza a data de nascimento de um cruzamento.
 *
 * A validação da data e das permissões é realizada pelo serviço
 * antes de esta função acessar o banco de dados.
 *
 * @param {number} id - Identificador do cruzamento.
 * @param {string} dataNascimento - Data no formato AAAA-MM-DD.
 * @returns {object|undefined} Cruzamento atualizado ou undefined se não existir.
 * @throws {Error} Erros inesperados durante a atualização no banco.
 */
function atualizarNascimento(id, dataNascimento) {
  db.prepare(`
    UPDATE reproducoes
    SET data_nascimento = ?
    WHERE id = ?
  `).run(dataNascimento, id);

  return buscar(id);
}

/**
 * Conta os filhotes vinculados aos cruzamentos de uma temporada.
 *
 * Utiliza JOIN para relacionar os filhotes aos registros de reprodução
 * e COUNT para calcular o total correspondente ao ano informado.
 *
 * @param {number} id - Ano da temporada de reprodução.
 * @returns {number} Quantidade de filhotes registrados na temporada.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function contarFilhotesTemporada(id) {
  return db.prepare(`
    SELECT COUNT(*) AS total
    FROM filhotes fi
    JOIN reproducoes r ON r.id = fi.reproducao_id
    WHERE r.temporada = ?
  `).get(id).total;
}

/**
 * Vincula uma ave a um registro de reprodução como filhote.
 *
 * A restrição UNIQUE da coluna ave_id impede que a mesma ave
 * seja vinculada a mais de uma reprodução, inclusive em requisições
 * simultâneas.
 *
 * @param {number} reproducaoId - Identificador do cruzamento.
 * @param {number} aveId - Identificador da ave que será vinculada.
 * @returns {void} Não retorna dados após a gravação.
 * @throws {Error} Erros inesperados ou violações de restrições do banco.
 */
function vincularFilhote(reproducaoId, aveId) {
  db.prepare(`
    INSERT INTO filhotes (reproducao_id, ave_id)
    VALUES (?, ?)
  `).run(reproducaoId, aveId);
}

module.exports = {
  listar,
  buscar,
  criar,
  atualizarNascimento,
  contarFilhotesTemporada,
  vincularFilhote
};
