/**
 * Persistência do histórico de movimentações das aves.
 * Camada: dados. Consultas SQL são parametrizadas e preservam o histórico da ave.
 */
const db=require('../database/db');
/** @returns {Array<object>} Movimentações com identificação da ave. */
function listar(){return db.prepare(`SELECT mo.*,a.nome AS nome_ave,a.anilha,u.nome AS responsavel FROM movimentacoes mo JOIN aves a ON a.id=mo.ave_id JOIN usuarios u ON u.id=mo.usuario_id ORDER BY mo.data_evento DESC`).all();}
/** @param {object} d Dados da movimentação. @returns {void} */
function criar(d){db.prepare('INSERT INTO movimentacoes (ave_id,tipo,data_evento,observacoes,usuario_id) VALUES (@ave_id,@tipo,@data_evento,@observacoes,@usuario_id)').run(d);}
module.exports={listar,criar};
