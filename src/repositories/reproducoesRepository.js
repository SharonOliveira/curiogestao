/**
 * Consultas SQL parametrizadas de cruzamentos e filhotes.
 * Camada: dados. JOINs relacionam os casais às aves e agregações contam filhotes por temporada.
 */
const db=require('../database/db');
/** @param {object} usuario Usuário autenticado para filtrar registros privados. @returns {Array<object>} Cruzamentos com nomes do casal e total de filhotes. */
function listar(usuario){const admin=db.prepare(`SELECT r.*,m.nome AS nome_macho,f.nome AS nome_femea,COUNT(fi.id) AS total_filhotes FROM reproducoes r JOIN aves m ON m.id=r.macho_id JOIN aves f ON f.id=r.femea_id LEFT JOIN filhotes fi ON fi.reproducao_id=r.id GROUP BY r.id ORDER BY r.data_cruzamento DESC`);const operador=db.prepare(`SELECT r.*,m.nome AS nome_macho,f.nome AS nome_femea,COUNT(fi.id) AS total_filhotes FROM reproducoes r JOIN aves m ON m.id=r.macho_id JOIN aves f ON f.id=r.femea_id LEFT JOIN filhotes fi ON fi.reproducao_id=r.id WHERE r.criado_por IS NULL OR r.criado_por=? GROUP BY r.id ORDER BY r.data_cruzamento DESC`);return usuario.papel==='ADMIN'?admin.all():operador.all(usuario.id);}
/** @param {number} id @returns {object|undefined} Cruzamento. */
function buscar(id){return db.prepare('SELECT * FROM reproducoes WHERE id=?').get(id);}
/** @param {object} d @param {number} usuarioId Responsável obtido do JWT. @returns {object} Cruzamento inserido. */
function criar(d,usuarioId){const r=db.prepare('INSERT INTO reproducoes (macho_id,femea_id,data_cruzamento,data_nascimento,temporada,observacoes,criado_por) VALUES (@macho_id,@femea_id,@data_cruzamento,@data_nascimento,@temporada,@observacoes,@criado_por)').run({...d,criado_por:usuarioId});return buscar(Number(r.lastInsertRowid));}
/** @param {number} id @param {string} dataNascimento Atualiza a data de nascimento informada posteriormente. @returns {object} Cruzamento atualizado. */
function atualizarNascimento(id,dataNascimento){db.prepare('UPDATE reproducoes SET data_nascimento=? WHERE id=?').run(dataNascimento,id);return buscar(id);}
/** @param {number} id @returns {number} Filhotes registrados na temporada. */
function contarFilhotesTemporada(id){return db.prepare(`SELECT COUNT(*) AS total FROM filhotes fi JOIN reproducoes r ON r.id=fi.reproducao_id WHERE r.temporada=?`).get(id).total;}
/** @param {number} reproducaoId @param {number} aveId Relaciona filhote ao cruzamento. */
function vincularFilhote(reproducaoId,aveId){db.prepare('INSERT INTO filhotes (reproducao_id,ave_id) VALUES (?,?)').run(reproducaoId,aveId);}
module.exports={listar,buscar,criar,atualizarNascimento,contarFilhotesTemporada,vincularFilhote};
