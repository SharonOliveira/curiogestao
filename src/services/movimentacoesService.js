/**
 * Valida movimentações e atualiza a situação atual da ave.
 * Camada: serviços. Uma ave encerrada não pode receber uma segunda movimentação de saída.
 */
const db=require('../database/db');const aves=require('../repositories/avesRepository');const repo=require('../repositories/movimentacoesRepository');const {RegraDeNegocioError}=require('./avesService');

/**
 * Registra uma transferência, falecimento ou fuga de uma ave.
 *
 * Regras de negócio:
 * - A ave precisa estar cadastrada e com situação ATIVO.
 * - O tipo deve ser TRANSFERENCIA, FALECIMENTO ou FUGA.
 * - A data do evento deve ser válida.
 * - Uma ave que já teve uma saída registrada não pode receber outra movimentação.
 *
 * A gravação do histórico e a atualização da situação da ave são realizadas
 * na mesma transação. Assim, evita-se registrar uma movimentação sem atualizar
 * a ave, ou atualizar a ave sem registrar o histórico correspondente.
 *
 * @param {object} body - Identificador da ave, tipo, data e observações do evento.
 * @param {number} usuarioId - Identificador do usuário obtido do token JWT.
 * @returns {{mensagem: string, status: string}} Confirmação e nova situação da ave.
 * @throws {RegraDeNegocioError} Status 400 para identificador, tipo, data ou observações inválidas.
 * @throws {RegraDeNegocioError} Status 404 quando a ave não é encontrada.
 * @throws {RegraDeNegocioError} Status 409 quando a ave já possui uma saída registrada.
 * @throws {Error} Erros inesperados durante a transação no banco de dados.
 */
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
