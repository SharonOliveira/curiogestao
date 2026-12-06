/**
 * Regras de negócio dos registros de reprodução.
 * Camada: serviços. A associação entre casal e filhotes é validada no servidor; o limite anual de nascimentos é aplicado no cadastro da ave.
 */
const repo=require('../repositories/reproducoesRepository');const db=require('../database/db');
const aves=require('../repositories/avesRepository');
const {RegraDeNegocioError}=require('./avesService');
const dataOk=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const d=new Date(`${v}T00:00:00Z`);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
/** Registra cruzamento. @param {object} body Dados do casal e data. @param {object} usuario Usuário autenticado. @returns {object} Cruzamento. @throws {RegraDeNegocioError} Para casal inválido. */
function criar(body,usuario){
 const macho_id=Number(body.macho_id),femea_id=Number(body.femea_id),data_cruzamento=String(body.data_cruzamento||'');
 if(!Number.isInteger(macho_id)||macho_id<=0||!Number.isInteger(femea_id)||femea_id<=0)throw new RegraDeNegocioError('Informe IDs válidos para o macho e a fêmea.',400);
 const macho=aves.buscarPorId(macho_id),femea=aves.buscarPorId(femea_id);
 if(!macho||!femea)throw new RegraDeNegocioError('Macho ou fêmea não encontrado.',400);
 if(macho_id===femea_id)throw new RegraDeNegocioError('O casal precisa ter duas aves diferentes.',400);
 if(macho.sexo!=='MACHO'||femea.sexo!=='FEMEA')throw new RegraDeNegocioError('Selecione um macho e uma fêmea cadastrados com esses sexos.',400);
 if(macho.status!=='ATIVO'||femea.status!=='ATIVO'||!macho.pertence_plantel||!femea.pertence_plantel)throw new RegraDeNegocioError('O casal precisa estar ativo e fazer parte do plantel.',400);
 if(usuario.papel!=='ADMIN'&&[macho,femea].some(a=>a.criado_por!==null&&a.criado_por!==usuario.id))throw new RegraDeNegocioError('Não é permitido usar aves privadas de outro usuário no cruzamento.',403);
 if(!dataOk(data_cruzamento))throw new RegraDeNegocioError('Data do cruzamento inválida.',400);
 if(body.data_nascimento&&!dataOk(body.data_nascimento))throw new RegraDeNegocioError('Data de nascimento inválida.',400);
 if(body.data_nascimento&&body.data_nascimento<data_cruzamento)throw new RegraDeNegocioError('A data de nascimento não pode ser anterior ao cruzamento.',400);
 const observacoes=body.observacoes?String(body.observacoes).trim():null;if(observacoes&&observacoes.length>1000)throw new RegraDeNegocioError('As observações devem ter no máximo 1000 caracteres.',400);
 return repo.criar({macho_id,femea_id,data_cruzamento,data_nascimento:body.data_nascimento||null,temporada:Number(data_cruzamento.slice(0,4)),observacoes},usuario.id);
}
/** Vincula uma ave nascida ao cruzamento depois de validar casal, origem e propriedade. @param {number} id @param {number} aveId @param {object} usuario Usuário autenticado. @returns {object} Confirmação. @throws {RegraDeNegocioError} Se vínculo ou permissão forem inválidos. */
function adicionarFilhote(id,aveId,usuario){
 const r=repo.buscar(id),ave=aves.buscarPorId(aveId);
 if(!r)throw new RegraDeNegocioError('Reprodução não encontrada.',404);
 if(usuario.papel!=='ADMIN'&&r.criado_por!==null&&r.criado_por!==usuario.id)throw new RegraDeNegocioError('Você não pode alterar a reprodução de outra pessoa.',403);
 if(!ave)throw new RegraDeNegocioError('Ave/filhote não encontrado.',404);
 if(usuario.papel!=='ADMIN'&&ave.criado_por!==null&&ave.criado_por!==usuario.id)throw new RegraDeNegocioError('Você não pode vincular o cadastro de outra pessoa.',403);
 if(ave.origem!=='CRIATORIO')throw new RegraDeNegocioError('Somente aves nascidas no criatório podem ser vinculadas como filhotes.',400);
 if(ave.status!=='ATIVO'||!ave.pertence_plantel)throw new RegraDeNegocioError('O filhote precisa estar ativo e fazer parte do plantel.',400);
 if(ave.pai_id!==r.macho_id||ave.mae_id!==r.femea_id)throw new RegraDeNegocioError('O pai e a mãe cadastrados no filhote precisam corresponder ao casal desta reprodução.',400);
 try{db.transaction(()=>repo.vincularFilhote(id,aveId))();}catch(e){if(e.code==='SQLITE_CONSTRAINT_UNIQUE')throw new RegraDeNegocioError('Este filhote já está vinculado a uma reprodução.');throw e;}
 return {mensagem:'Filhote vinculado à reprodução.',temporada:r.temporada,total_na_temporada:repo.contarFilhotesTemporada(r.temporada)};
}

/** Atualiza a data de nascimento de um cruzamento. @param {number} id @param {string} data @param {object} usuario Usuário autenticado. @returns {object} Cruzamento atualizado. @throws {RegraDeNegocioError} Se a data ou a permissão forem inválidas. */
function atualizarNascimento(id,data,usuario){
 const r=repo.buscar(id);if(!r)throw new RegraDeNegocioError('Reprodução não encontrada.',404);
 if(usuario.papel!=='ADMIN'&&r.criado_por!==null&&r.criado_por!==usuario.id)throw new RegraDeNegocioError('Você não pode alterar a reprodução de outra pessoa.',403);
 if(!dataOk(data))throw new RegraDeNegocioError('Data de nascimento inválida.',400);
 if(data<r.data_cruzamento)throw new RegraDeNegocioError('A data de nascimento não pode ser anterior ao cruzamento.',400);
 return repo.atualizarNascimento(id,data);
}

module.exports={listar:repo.listar,criar,adicionarFilhote,atualizarNascimento};
