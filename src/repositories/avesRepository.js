
/**
 * Executa consultas SQL parametrizadas relacionadas às aves.
 * Camada: repositório. Centraliza o acesso à tabela aves e seus relacionamentos.
 *
 * Os parâmetros SQL evitam que valores recebidos sejam interpretados
 * como parte dos comandos SQL.
 */
const db = require('../database/db');

/**
 * Lista as aves visíveis para o usuário autenticado.
 *
 * Administradores consultam todos os registros. Operadores consultam
 * os registros públicos e aqueles cadastrados por eles próprios.
 *
 * Utiliza LEFT JOIN para recuperar os nomes e as anilhas dos pais,
 * mesmo quando a ave ainda não possui pai ou mãe cadastrados.
 *
 * @param {object} usuario - Usuário autenticado.
 * @returns {Array<object>} Lista de aves com dados de seus pais.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function listar(usuario) {
  const consultaAdmin = db.prepare(`
    SELECT
      a.*,
      p.nome AS nome_pai,
      p.anilha AS anilha_pai,
      m.nome AS nome_mae,
      m.anilha AS anilha_mae
    FROM aves a
    LEFT JOIN aves p ON p.id = a.pai_id
    LEFT JOIN aves m ON m.id = a.mae_id
    ORDER BY a.id DESC
  `);

  const consultaOperador = db.prepare(`
    SELECT
      a.*,
      p.nome AS nome_pai,
      p.anilha AS anilha_pai,
      m.nome AS nome_mae,
      m.anilha AS anilha_mae
    FROM aves a
    LEFT JOIN aves p ON p.id = a.pai_id
    LEFT JOIN aves m ON m.id = a.mae_id
    WHERE a.criado_por IS NULL OR a.criado_por = ?
    ORDER BY a.id DESC
  `);

  return usuario.papel === 'ADMIN'
    ? consultaAdmin.all()
    : consultaOperador.all(usuario.id);
}

/**
 * Busca uma ave pelo identificador.
 *
 * Recupera também os nomes e as anilhas do pai e da mãe,
 * quando esses registros existem.
 *
 * @param {number} id - Identificador da ave.
 * @returns {object|undefined} Ave encontrada ou undefined se não existir.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function buscarPorId(id) {
  return db.prepare(`
    SELECT
      a.*,
      p.nome AS nome_pai,
      p.anilha AS anilha_pai,
      m.nome AS nome_mae,
      m.anilha AS anilha_mae
    FROM aves a
    LEFT JOIN aves p ON p.id = a.pai_id
    LEFT JOIN aves m ON m.id = a.mae_id
    WHERE a.id = ?
  `).get(id);
}

/**
 * Cadastra uma nova ave no banco de dados.
 *
 * O responsável pelo cadastro é recebido separadamente dos dados
 * preenchidos pelo usuário, permitindo associar o registro à sessão autenticada.
 *
 * @param {object} dados - Dados validados da ave.
 * @param {number} usuarioId - Identificador do usuário autenticado.
 * @returns {object} Ave inserida, incluindo seus dados relacionados.
 * @throws {Error} Erros inesperados ou violações de restrições do banco.
 */
function criar(dados, usuarioId) {
  const info = db.prepare(`
    INSERT INTO aves (
      nome, anilha, tipo_anilha, apelido, nome_cientifico, sexo,
      data_nascimento, origem, ctf, pai_id, mae_id, status,
      pertence_plantel, observacoes, criado_por
    )
    VALUES (
      @nome, @anilha, @tipo_anilha, @apelido, @nome_cientifico, @sexo,
      @data_nascimento, @origem, @ctf, @pai_id, @mae_id, 'ATIVO',
      @pertence_plantel, @observacoes, @criado_por
    )
  `).run({
    ...dados,
    criado_por: usuarioId
  });

  return buscarPorId(Number(info.lastInsertRowid));
}

/**
 * Atualiza os dados de uma ave existente.
 *
 * O identificador é informado separadamente dos dados para manter
 * explícito qual registro será alterado.
 *
 * @param {number} id - Identificador da ave.
 * @param {object} dados - Dados validados para atualização.
 * @returns {object|undefined} Ave atualizada ou undefined se não existir.
 * @throws {Error} Erros inesperados ou violações de restrições do banco.
 */
function atualizar(id, dados) {
  db.prepare(`
    UPDATE aves SET
      nome = @nome,
      anilha = @anilha,
      tipo_anilha = @tipo_anilha,
      apelido = @apelido,
      nome_cientifico = @nome_cientifico,
      sexo = @sexo,
      data_nascimento = @data_nascimento,
      origem = @origem,
      ctf = @ctf,
      pai_id = @pai_id,
      mae_id = @mae_id,
      observacoes = @observacoes,
      pertence_plantel = @pertence_plantel,
      atualizado_em = CURRENT_TIMESTAMP
    WHERE id = @id
  `).run({
    ...dados,
    id
  });

  return buscarPorId(id);
}

/**
 * Exclui uma ave pelo identificador.
 *
 * As chaves estrangeiras do banco impedem a exclusão quando existem
 * registros relacionados que precisam preservar a integridade dos dados.
 *
 * @param {number} id - Identificador da ave.
 * @returns {boolean} true se um registro foi excluído; caso contrário, false.
 * @throws {Error} Erros inesperados ou violações de chaves estrangeiras.
 */
function excluir(id) {
  return db.prepare('DELETE FROM aves WHERE id = ?').run(id).changes > 0;
}

/**
 * Conta as aves nascidas no criatório em determinado ano civil.
 *
 * O filtro considera a origem e o ano da data de nascimento,
 * independentemente da situação atual ou da permanência no plantel.
 *
 * @param {number} ano - Ano civil de nascimento.
 * @param {number|null} excluirId - Ave que deve ser desconsiderada na contagem.
 * @returns {number} Quantidade de aves nascidas no criatório naquele ano.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function contarNascidosNoAno(ano, excluirId = null) {
  const todos = db.prepare(`
    SELECT COUNT(*) AS total
    FROM aves
    WHERE origem = 'CRIATORIO'
      AND substr(data_nascimento, 1, 4) = ?
  `);

  const semAtual = db.prepare(`
    SELECT COUNT(*) AS total
    FROM aves
    WHERE origem = 'CRIATORIO'
      AND substr(data_nascimento, 1, 4) = ?
      AND id <> ?
  `);

  return excluirId === null
    ? todos.get(String(ano)).total
    : semAtual.get(String(ano), excluirId).total;
}

/**
 * Conta as aves ativas que pertencem atualmente ao plantel.
 *
 * @returns {number} Quantidade de aves ativas no plantel.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function contarAtivas() {
  return db.prepare(`
    SELECT COUNT(*) AS total
    FROM aves
    WHERE status = 'ATIVO' AND pertence_plantel = 1
  `).get().total;
}

/**
 * Calcula indicadores gerais do plantel.
 *
 * Utiliza agregações SQL para obter totais de aves cadastradas,
 * ativas, machos, fêmeas e aves nascidas no criatório que permanecem
 * ativas no plantel.
 *
 * @returns {object} Indicadores agregados do plantel.
 * @throws {Error} Erros inesperados durante a consulta ao banco.
 */
function indicadores() {
  return db.prepare(`
    SELECT
      COUNT(*) AS total_cadastradas,
      SUM(CASE WHEN status = 'ATIVO' AND pertence_plantel = 1 THEN 1 ELSE 0 END) AS total_ativas,
      SUM(CASE WHEN sexo = 'MACHO' AND status = 'ATIVO' AND pertence_plantel = 1 THEN 1 ELSE 0 END) AS machos,
      SUM(CASE WHEN sexo = 'FEMEA' AND status = 'ATIVO' AND pertence_plantel = 1 THEN 1 ELSE 0 END) AS femeas,
      SUM(CASE WHEN origem = 'CRIATORIO' AND status = 'ATIVO' AND pertence_plantel = 1 THEN 1 ELSE 0 END) AS nascidas_no_criatorio
    FROM aves
  `).get();
}

module.exports = {
  listar,
  buscarPorId,
  criar,
  atualizar,
  excluir,
  contarAtivas,
  contarNascidosNoAno,
  indicadores
};
