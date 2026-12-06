/**
 * Valida movimentações e atualiza a situação atual da ave.
 * Camada: serviços. Uma ave encerrada não pode receber uma segunda movimentação de saída.
 */
const db=require('../database/db');const aves=require('../repositories/avesRepository');const repo=require('../repositories/movimentacoesRepository');const {RegraDeNegocioError}=require('./avesService');
/** Registra transferência, falecimento ou fuga. @param {object} body Dados do evento. @param {number} usuarioId ID obtido do JWT. @returns {object} Confirmação. @throws {RegraDeNegocioError} Para dados ou situação inválidos. */
function criar(body,usuarioId){
 const aveId=Number(body.ave_id),ave=Number.isInteger(aveId)&&aveId>0?aves.buscarPorId(aveId):null,tipo=String(body.tipo||''),data=String(body.data_evento||''),observacoes=body.observacoes?String(body.observacoes).trim():null;
 if(!Number.isInteger(aveId)||aveId<=0)throw new RegraDeNegocioError('Identificação da ave inválida.',400);
 if(observacoes&&observacoes.length>1000)throw new RegraDeNegocioError('As observações devem ter no máximo 1000 caracteres.',400);
 if(!ave)throw new RegraDeNegocioError('Ave não encontrada.',404);
 if(ave.status!=='ATIVO')throw new RegraDeNegocioError('Esta ave já possui situação de saída registrada.');
 if(!['TRANSFERENCIA','FALECIMENTO','FUGA'].includes(tipo))throw new RegraDeNegocioError('Tipo de movimentação inválido.',400);
 const dataConvertida=new Date(`${data}T00:00:00Z`);if(!/^\d{4}-\d{2}-\d{2}$/.test(data)||Number.isNaN(dataConvertida.getTime())||dataConvertida.toISOString().slice(0,10)!==data)throw new RegraDeNegocioError('Data do evento inválida.',400);
 const status={TRANSFERENCIA:'TRANSFERIDO',FALECIMENTO:'FALECIDO',FUGA:'FUGIU'}[tipo];
 const tx=db.transaction(()=>{repo.criar({ave_id:aveId,tipo,data_evento:data,observacoes,usuario_id:usuarioId});db.prepare('UPDATE aves SET status=?,pertence_plantel=0,atualizado_em=CURRENT_TIMESTAMP WHERE id=?').run(status,aveId);});
 tx();return {mensagem:'Movimentação registrada.',status};
}
module.exports={listar:repo.listar,criar};
