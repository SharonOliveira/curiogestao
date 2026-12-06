/**
 * Aplica validações e regras de negócio do cadastro de aves.
 * Camada: serviços. Garante que a interface não seja a única responsável pela integridade dos dados.
 */
const repo = require('../repositories/avesRepository');
const db = require('../database/db');


/**
 * Representa erros de validação e regras de negócio da aplicação.
 * Permite associar um status HTTP ao erro para o middleware central.
 */
class RegraDeNegocioError extends Error {
  /**
   * Cria um erro de regra de negócio.
   *
   * @param {string} message - Mensagem que explica o problema.
   * @param {number} status - Status HTTP associado ao erro.
   * @returns {void}
   */
  constructor(message, status = 409) {
    super(message);
    this.status = status;
    this.name = 'RegraDeNegocioError';
  }
}

/**
 * Converte um valor em texto e verifica se ele é obrigatório.
 *
 * A normalização evita que espaços em branco sejam aceitos como
 * informações válidas nos campos do cadastro.
 *
 * @param {*} valor - Valor recebido do formulário.
 * @param {string} campo - Nome do campo usado na mensagem de erro.
 * @param {boolean} obrigatorio - Indica se o preenchimento é obrigatório.
 * @returns {string|null} Texto normalizado ou null para campo opcional vazio.
 * @throws {RegraDeNegocioError} Status 400 quando o campo obrigatório está vazio.
 */
function texto(valor, campo, obrigatorio = true) {
  if (valor === undefined || valor === null || String(valor).trim() === '') {
    if (obrigatorio) {
      throw new RegraDeNegocioError(`O campo ${campo} é obrigatório.`, 400);
    }

    return null;
  }

  return String(valor).trim();
}

/**
 * Verifica se uma data está no formato AAAA-MM-DD e representa uma data real.
 *
 * A comparação após a conversão impede aceitar datas inexistentes,
 * como 31 de fevereiro.
 *
 * @param {string|null} valor - Data recebida para validação.
 * @returns {boolean} true se a data for válida ou não tiver sido informada.
 * Não lança erros próprios.
 */
function dataValida(valor) {
  if (!valor) {
    return true;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }

  const data = new Date(`${valor}T00:00:00Z`);

  return (
    !Number.isNaN(data.getTime()) &&
    data.toISOString().slice(0, 10) === valor
  );
}


/**
 * Valida e normaliza os dados recebidos do formulário de aves.
 *
 * Confere os campos obrigatórios, formatos, datas, identificação dos pais
 * e permissão para utilizar ascendentes cadastrados por outros usuários.
 *
 * Regra de negócio: o pai deve ser macho e a mãe deve ser fêmea.
 * Regra de segurança: usuários não administradores não podem utilizar
 * como ascendentes cadastros privados pertencentes a terceiros.
 *
 * @param {object} body - Dados enviados pelo formulário ou pela API.
 * @param {object} usuario - Usuário autenticado, usado na validação de propriedade.
 * @returns {object} Dados normalizados para gravação no banco de dados.
 * @throws {RegraDeNegocioError} Status 400 para campos ou valores inválidos.
 * @throws {RegraDeNegocioError} Status 403 para acesso a ascendente privado de terceiro.
 * @throws {Error} Erros inesperados durante a consulta aos repositórios.
 */
function validarDados(body, usuario) {
  const sexo = texto(body.sexo, 'sexo');
  const tipo = texto(body.tipo_anilha, 'tipo da anilha');
  const origem = texto(body.origem, 'origem');

  if (!['MACHO', 'FEMEA', 'NAO_INFORMADO'].includes(sexo)) {
    throw new RegraDeNegocioError('Sexo inválido.', 400);
  }

  if (!['IBAMA', 'PERSONALIZADA'].includes(tipo)) {
    throw new RegraDeNegocioError('Tipo de anilha inválido.', 400);
  }

  if (!['CRIATORIO', 'TERCEIROS', 'DESCONHECIDA'].includes(origem)) {
    throw new RegraDeNegocioError('Origem inválida.', 400);
  }

  const nascimento = texto(body.data_nascimento, 'data de nascimento', false);

  if (!dataValida(nascimento)) {
    throw new RegraDeNegocioError('Data de nascimento inválida. Use AAAA-MM-DD.', 400);
  }

  // Impede registrar uma ave com nascimento posterior à data atual.
  if (nascimento && nascimento > new Date().toISOString().slice(0, 10)) {
    throw new RegraDeNegocioError('A data de nascimento não pode estar no futuro.', 400);
  }

  // A data é obrigatória para contabilizar corretamente os nascimentos do criatório.
  if (origem === 'CRIATORIO' && !nascimento) {
    throw new RegraDeNegocioError('Informe a data de nascimento para aves nascidas no criatório.', 400);
  }

  const temPai = body.pai_id !== undefined && body.pai_id !== null && body.pai_id !== '';
  const temMae = body.mae_id !== undefined && body.mae_id !== null && body.mae_id !== '';

  const pai = temPai ? Number(body.pai_id) : null;
  const mae = temMae ? Number(body.mae_id) : null;

  if (
    (temPai && (!Number.isInteger(pai) || pai <= 0)) ||
    (temMae && (!Number.isInteger(mae) || mae <= 0))
  ) {
    throw new RegraDeNegocioError('Identificação de pai ou mãe inválida.', 400);
  }

  if (pai && mae && pai === mae) {
    throw new RegraDeNegocioError('Pai e mãe não podem ser a mesma ave.', 400);
  }

  const avePai = pai ? repo.buscarPorId(pai) : null;
  const aveMae = mae ? repo.buscarPorId(mae) : null;

  // Confere o sexo dos ascendentes para preservar a coerência da genealogia.
  if (pai && (!avePai || avePai.sexo !== 'MACHO')) {
    throw new RegraDeNegocioError('O pai informado precisa estar cadastrado como macho.', 400);
  }

  if (mae && (!aveMae || aveMae.sexo !== 'FEMEA')) {
    throw new RegraDeNegocioError('A mãe informada precisa estar cadastrada como fêmea.', 400);
  }

  // Evita que um usuário utilize como ascendente um cadastro privado de outro usuário.
  if (
    usuario?.papel !== 'ADMIN' &&
    [avePai, aveMae].filter(Boolean).some(
      ave => ave.criado_por !== null && ave.criado_por !== usuario.id
    )
  ) {
    throw new RegraDeNegocioError(
      'Não é permitido usar como ascendente um cadastro privado de outro usuário.',
      403
    );
  }

  const nome = texto(body.nome, 'nome');
  const anilha = texto(body.anilha, 'anilha');
  const apelido = texto(body.apelido, 'apelido', false);
  const cientifico = texto(body.nome_cientifico, 'nome científico', false) || 'Sporophila angolensis';
  const ctf = texto(body.ctf, 'CTF', false);
  const observacoes = texto(body.observacoes, 'observações', false);

  if (
    nome.length > 100 ||
    anilha.length > 60 ||
    (apelido && apelido.length > 100) ||
    cientifico.length > 150 ||
    (ctf && ctf.length > 80) ||
    (observacoes && observacoes.length > 1000)
  ) {
    throw new RegraDeNegocioError('Um ou mais campos ultrapassaram o tamanho permitido.', 400);
  }

  if (!/^[A-Za-z0-9./_-]+$/.test(anilha)) {
    throw new RegraDeNegocioError(
      'A anilha deve conter somente letras, números, ponto, barra, hífen ou sublinhado.',
      400
    );
  }

  if (
    body.pertence_plantel !== undefined &&
    ![true, false, 'true', 'false', 0, 1, '0', '1'].includes(body.pertence_plantel)
  ) {
    throw new RegraDeNegocioError('O indicador de participação no plantel é inválido.', 400);
  }

  return {
    nome,
    anilha,
    tipo_anilha: tipo,
    apelido,
    nome_cientifico: cientifico,
    sexo,
    data_nascimento: nascimento,
    origem,
    ctf,
    pai_id: pai,
    mae_id: mae,
    observacoes,
    pertence_plantel: [false, 'false', 0, '0'].includes(body.pertence_plantel) ? 0 : 1
  };
}

/** Cadastra ave e aplica o limite de 100 aves ativas. @param {object} body @param {object} usuario Usuário autenticado. @returns {object} Ave criada. @throws {RegraDeNegocioError} 409 para anilha duplicada ou limite atingido. */
function criar(body, usuario) {
  const dados = validarDados(body, usuario);
  const inserir = db.transaction(() => {
    if (dados.pertence_plantel && repo.contarAtivas() >= 100) throw new RegraDeNegocioError('Limite de 100 aves ativas no plantel atingido.');
    // Conta todos os nascidos no criatório por data de nascimento, não apenas os vinculados a uma reprodução, para impedir que o limite seja contornado.
    if (dados.origem === 'CRIATORIO' && repo.contarNascidosNoAno(Number(dados.data_nascimento.slice(0,4))) >= 35) throw new RegraDeNegocioError('Limite de 35 filhotes nascidos no ano atingido.');
    return repo.criar(dados, usuario.id);
  });
  try { return inserir(); }
  catch (e) { if (String(e.message).includes('aves.anilha')) throw new RegraDeNegocioError('Já existe uma ave cadastrada com esta anilha.'); throw e; }
}


/**
 * Exclui o cadastro de uma ave quando não existem vínculos que impeçam a operação.
 *
 * A restrição de chave estrangeira protege a integridade da genealogia
 * e do histórico, impedindo que registros relacionados fiquem sem referência.
 *
 * @param {number} id - Identificador da ave que será excluída.
 * @returns {void} Não retorna conteúdo quando a exclusão é realizada.
 * @throws {RegraDeNegocioError} Status 404 quando a ave não é encontrada.
 * @throws {RegraDeNegocioError} Status 409 quando existem vínculos que impedem a exclusão.
 * @throws {Error} Erros inesperados durante a operação no banco de dados.
 */

function atualizar(id,body,usuario) {
  if (!repo.buscarPorId(id)) throw new RegraDeNegocioError('Ave não encontrada.',404);
  const dados=validarDados(body,usuario);
  const checarCiclo = db.prepare(`WITH RECURSIVE ancestrais(id,pai_id,mae_id) AS (SELECT id,pai_id,mae_id FROM aves WHERE id=? UNION SELECT a.id,a.pai_id,a.mae_id FROM aves a JOIN ancestrais x ON a.id=x.pai_id OR a.id=x.mae_id) SELECT id FROM ancestrais`);
  for (const parentId of [dados.pai_id,dados.mae_id].filter(Boolean)) if (checarCiclo.all(parentId).some(a=>a.id===id)) throw new RegraDeNegocioError('Não é possível criar um ciclo na genealogia.',400);
  const tx=db.transaction(()=>{const atual=repo.buscarPorId(id);if(!atual.pertence_plantel && dados.pertence_plantel && repo.contarAtivas()>=100) throw new RegraDeNegocioError('Limite de 100 aves ativas no plantel atingido.');if(dados.origem==='CRIATORIO'&&repo.contarNascidosNoAno(Number(dados.data_nascimento.slice(0,4)),id)>=35&&!(atual.origem==='CRIATORIO'&&atual.data_nascimento?.slice(0,4)===dados.data_nascimento.slice(0,4)))throw new RegraDeNegocioError('Limite de 35 filhotes nascidos no ano atingido.');return repo.atualizar(id,dados);});
  try { return tx(); }
  catch(e) { if(String(e.message).includes('aves.anilha')) throw new RegraDeNegocioError('Já existe uma ave cadastrada com esta anilha.'); throw e; }
}
/** Exclui cadastro sem vínculos. @param {number} id @returns {void} @throws {RegraDeNegocioError} Se houver dependências. */
function excluir(id) {
  if (!repo.buscarPorId(id)) throw new RegraDeNegocioError('Ave não encontrada.',404);
  try { if(!repo.excluir(id)) throw new RegraDeNegocioError('Não foi possível excluir a ave.'); }
  catch(e) { if(e.code==='SQLITE_CONSTRAINT_FOREIGNKEY') throw new RegraDeNegocioError('Esta ave possui vínculos de genealogia ou histórico e não pode ser excluída.'); throw e; }
}

/**
 * Monta a árvore genealógica de uma ave, consultando seus ascendentes.
 *
 * A consulta é limitada a cinco gerações para evitar buscas excessivas.
 * O conjunto de identificadores visitados impede recursão infinita
 * caso exista algum ciclo nos registros genealógicos.
 *
 * @param {number} id - Identificador da ave inicial da consulta.
 * @returns {object} Árvore genealógica com os dados da ave, pai e mãe.
 * @throws {RegraDeNegocioError} Status 404 quando a ave não é encontrada.
 * @throws {Error} Erros inesperados durante a consulta ao banco de dados.
 */

function genealogia(id) {
  if(!repo.buscarPorId(id)) throw new RegraDeNegocioError('Ave não encontrada.',404);
  const consulta=db.prepare('SELECT id,nome,anilha,sexo,pai_id,mae_id FROM aves WHERE id=?');

  /**
   * Monta recursivamente os dados de uma ave e de seus ascendentes.
   *
   * O limite de cinco gerações controla a profundidade da consulta.
   * O conjunto visitados identifica aves já percorridas no caminho atual,
   * evitando recursão infinita em caso de ciclo genealógico.
   *
   * @param {number|null} aveId - Identificador da ave consultada.
   * @param {number} geracao - Nível atual da árvore genealógica.
   * @param {Set<number>} visitados - Identificadores já percorridos.
   * @returns {object|null} Dados da ave com pai e mãe, ou null quando não houver ascendente.
   */

  function montar(aveId,geracao,visitados=new Set()) {
    if(!aveId || geracao>5) return null;
    if(visitados.has(aveId)) return {id:aveId,erro:'Ciclo genealógico detectado'};
    const ave=consulta.get(aveId); if(!ave) return null;
    const novo=new Set(visitados); novo.add(aveId);
    return {...ave,geracao,pai:montar(ave.pai_id,geracao+1,novo),mae:montar(ave.mae_id,geracao+1,novo)};
  }
  return montar(id,0);
}
module.exports={listar:repo.listar,buscarPorId:repo.buscarPorId,criar,atualizar,excluir,genealogia,indicadores:repo.indicadores,RegraDeNegocioError};
