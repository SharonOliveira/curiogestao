/**
 * Executa consultas SQL parametrizadas relacionadas às aves.
 * Camada: dados. Não contém regras HTTP; valores são vinculados por parâmetros para evitar SQL injection.
 */
const db = require('../database/db');

/** @param {object} usuario Usuário autenticado para filtrar registros privados. @returns {Array<object>} Lista de aves com nomes do pai e da mãe. */
function listar(usuario) {
  const consultaAdmin = db.prepare(`SELECT a.*, p.nome AS nome_pai, p.anilha AS anilha_pai, m.nome AS nome_mae, m.anilha AS anilha_mae FROM aves a LEFT JOIN aves p ON p.id=a.pai_id LEFT JOIN aves m ON m.id=a.mae_id ORDER BY a.id DESC`);
  const consultaOperador = db.prepare(`SELECT a.*, p.nome AS nome_pai, p.anilha AS anilha_pai, m.nome AS nome_mae, m.anilha AS anilha_mae FROM aves a LEFT JOIN aves p ON p.id=a.pai_id LEFT JOIN aves m ON m.id=a.mae_id WHERE a.criado_por IS NULL OR a.criado_por=? ORDER BY a.id DESC`);
  return usuario.papel === 'ADMIN' ? consultaAdmin.all() : consultaOperador.all(usuario.id);
}
/** @param {number} id @returns {object|undefined} Ave encontrada. */
function buscarPorId(id) {
  return db.prepare(`SELECT a.*, p.nome AS nome_pai, p.anilha AS anilha_pai, m.nome AS nome_mae, m.anilha AS anilha_mae
    FROM aves a LEFT JOIN aves p ON p.id=a.pai_id LEFT JOIN aves m ON m.id=a.mae_id WHERE a.id=?`).get(id);
}
/** @param {object} dados @param {number} usuarioId Responsável obtido do JWT. @returns {object} Ave inserida. @throws {Error} Em caso de violação de restrição. */
function criar(dados, usuarioId) {
  const info = db.prepare(`INSERT INTO aves (nome,anilha,tipo_anilha,apelido,nome_cientifico,sexo,data_nascimento,origem,ctf,pai_id,mae_id,status,pertence_plantel,observacoes,criado_por)
    VALUES (@nome,@anilha,@tipo_anilha,@apelido,@nome_cientifico,@sexo,@data_nascimento,@origem,@ctf,@pai_id,@mae_id,'ATIVO',@pertence_plantel,@observacoes,@criado_por)`).run({...dados,criado_por:usuarioId});
  return buscarPorId(Number(info.lastInsertRowid));
}
/** @param {number} id @param {object} dados @returns {object|undefined} Ave atualizada. */
function atualizar(id, dados) {
  db.prepare(`UPDATE aves SET nome=@nome,anilha=@anilha,tipo_anilha=@tipo_anilha,apelido=@apelido,nome_cientifico=@nome_cientifico,sexo=@sexo,
    data_nascimento=@data_nascimento,origem=@origem,ctf=@ctf,pai_id=@pai_id,mae_id=@mae_id,observacoes=@observacoes,pertence_plantel=@pertence_plantel,atualizado_em=CURRENT_TIMESTAMP WHERE id=@id`).run({...dados,id});
  return buscarPorId(id);
}
/** @param {number} id Remove uma ave sem histórico relacionado. @returns {boolean} */
function excluir(id) { return db.prepare('DELETE FROM aves WHERE id=?').run(id).changes > 0; }
/** @param {number} ano Ano civil de nascimento. @returns {number} Filhotes nascidos no criatório naquele ano, mesmo que depois saiam do plantel. */
function contarNascidosNoAno(ano, excluirId=null) {
  const todos=db.prepare("SELECT COUNT(*) AS total FROM aves WHERE origem='CRIATORIO' AND substr(data_nascimento,1,4)=?");
  const semAtual=db.prepare("SELECT COUNT(*) AS total FROM aves WHERE origem='CRIATORIO' AND substr(data_nascimento,1,4)=? AND id<>?");
  return excluirId===null?todos.get(String(ano)).total:semAtual.get(String(ano),excluirId).total;
}
/** @returns {number} Quantidade de aves ativas pertencentes ao plantel. */
function contarAtivas() { return db.prepare("SELECT COUNT(*) AS total FROM aves WHERE status='ATIVO' AND pertence_plantel=1").get().total; }
/** @returns {object} Indicadores agregados do plantel. */
function indicadores() {
  return db.prepare(`SELECT COUNT(*) AS total_cadastradas,
    SUM(CASE WHEN status='ATIVO' AND pertence_plantel=1 THEN 1 ELSE 0 END) AS total_ativas,
    SUM(CASE WHEN sexo='MACHO' AND status='ATIVO' AND pertence_plantel=1 THEN 1 ELSE 0 END) AS machos,
    SUM(CASE WHEN sexo='FEMEA' AND status='ATIVO' AND pertence_plantel=1 THEN 1 ELSE 0 END) AS femeas,
    SUM(CASE WHEN origem='CRIATORIO' AND status='ATIVO' AND pertence_plantel=1 THEN 1 ELSE 0 END) AS nascidas_no_criatorio
    FROM aves`).get();
}
module.exports = {listar,buscarPorId,criar,atualizar,excluir,contarAtivas,contarNascidosNoAno,indicadores};
