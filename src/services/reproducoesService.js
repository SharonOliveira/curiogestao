/**
 * Regras de negócio dos registros de reprodução.
 * Camada: serviços. A associação entre casal e filhotes é validada no servidor; o limite anual de nascimentos é aplicado no cadastro da ave.
 */
const repo=require('../repositories/reproducoesRepository');const db=require('../database/db');
const aves=require('../repositories/avesRepository');
const {RegraDeNegocioError}=require('./avesService');

/**
 * Verifica se uma data está no formato AAAA-MM-DD e representa uma data real.
 *
 * A conversão e a comparação impedem a aceitação de datas inexistentes,
 * como 31 de fevereiro.
 *
 * @param {string} v - Data recebida para validação.
 * @returns {boolean} true quando a data é válida; caso contrário, false.
 * Não lança erros próprios.
 */
const dataOk = v => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) {
    return false;
  }

  const d = new Date(`${v}T00:00:00Z`);

  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/**
 * Registra um cruzamento entre um macho e uma fêmea.
 *
 * Regras de negócio:
 * - O casal deve ser formado por duas aves diferentes.
 * - O macho deve estar cadastrado como MACHO e a fêmea como FEMEA.
 * - Ambas devem estar ativas e pertencer ao plantel.
 * - Usuários não administradores não podem utilizar aves privadas de terceiros.
 * - A data de nascimento, quando informada, não pode ser anterior ao cruzamento.
 *
 * A temporada é definida pelo ano da data do cruzamento.
 * O limite anual de nascimentos é aplicado no serviço de cadastro de aves.
 *
 * @param {object} body - Dados do casal, datas e observações.
 * @param {object} usuario - Usuário autenticado responsável pelo registro.
 * @returns {object} Dados do cruzamento criado.
 * @throws {RegraDeNegocioError} Status 400 para IDs, casal, datas ou observações inválidas.
 * @throws {RegraDeNegocioError} Status 403 quando o usuário não pode utilizar aves privadas de terceiros.
 * @throws {Error} Erros inesperados durante a gravação no banco de dados.
 */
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

/**
 * Vincula uma ave nascida no criatório a um registro de reprodução.
 *
 * Regras de negócio:
 * - A reprodução e a ave precisam estar cadastradas.
 * - O filhote deve ter origem CRIATORIO e estar ativo no plantel.
 * - O pai e a mãe cadastrados no filhote devem corresponder ao casal.
 * - Usuários não administradores só podem alterar registros próprios.
 * - Uma ave não pode ser vinculada a mais de uma reprodução.
 *
 * A restrição UNIQUE no banco de dados protege o vínculo contra duplicidade,
 * inclusive quando duas requisições tentam vinculá-lo simultaneamente.
 *
 * @param {number} id - Identificador do registro de reprodução.
 * @param {number} aveId - Identificador da ave que será vinculada.
 * @param {object} usuario - Usuário autenticado responsável pela operação.
 * @returns {{mensagem: string, temporada: number, total_na_temporada: number}}
 * Confirmação do vínculo e quantidade de filhotes na temporada.
 * @throws {RegraDeNegocioError} Status 400 para origem, situação ou genealogia inválida.
 * @throws {RegraDeNegocioError} Status 403 quando o usuário não tem permissão.
 * @throws {RegraDeNegocioError} Status 404 quando a reprodução ou ave não existe.
 * @throws {RegraDeNegocioError} Status 409 quando o filhote já está vinculado.
 * @throws {Error} Erros inesperados durante a operação no banco de dados.
 */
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


/**
 * Atualiza a data de nascimento registrada em um cruzamento.
 *
 * Regras de negócio:
 * - A reprodução precisa existir.
 * - Usuários não administradores só podem alterar reproduções próprias.
 * - A data informada deve ser válida e não pode ser anterior ao cruzamento.
 *
 * A validação é realizada no servidor para impedir que datas inválidas
 * sejam gravadas mesmo quando a requisição não vem da interface.
 *
 * @param {number} id - Identificador do registro de reprodução.
 * @param {string} data - Nova data de nascimento no formato AAAA-MM-DD.
 * @param {object} usuario - Usuário autenticado responsável pela operação.
 * @returns {object} Dados do cruzamento atualizado.
 * @throws {RegraDeNegocioError} Status 404 quando a reprodução não existe.
 * @throws {RegraDeNegocioError} Status 403 quando o usuário não tem permissão.
 * @throws {RegraDeNegocioError} Status 400 quando a data é inválida ou anterior ao cruzamento.
 * @throws {Error} Erros inesperados durante a atualização no banco de dados.
 */
function atualizarNascimento(id,data,usuario){
 const r=repo.buscar(id);if(!r)throw new RegraDeNegocioError('Reprodução não encontrada.',404);
 if(usuario.papel!=='ADMIN'&&r.criado_por!==null&&r.criado_por!==usuario.id)throw new RegraDeNegocioError('Você não pode alterar a reprodução de outra pessoa.',403);
 if(!dataOk(data))throw new RegraDeNegocioError('Data de nascimento inválida.',400);
 if(data<r.data_cruzamento)throw new RegraDeNegocioError('A data de nascimento não pode ser anterior ao cruzamento.',400);
 return repo.atualizarNascimento(id,data);
}

module.exports={listar:repo.listar,criar,adicionarFilhote,atualizarNascimento};
