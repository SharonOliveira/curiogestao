
/**
 * Regras de negócio para cadastro e autenticação de usuários.
 * Camada: serviço. Valida dados, verifica senhas e gera tokens JWT.
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const repository = require('../repositories/authRepository');
const config = require('../config/env');

/**
 * Cria um erro com status HTTP para ser tratado pelo middleware central.
 *
 * @param {number} status - Código HTTP associado ao erro.
 * @param {string} mensagem - Mensagem apresentada ao cliente.
 * @returns {Error} Objeto de erro com a propriedade status.
 * Não lança erros próprios.
 */
function criarErro(status, mensagem) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

/**
 * Verifica se um endereço de e-mail possui formato válido.
 *
 * @param {string} email - Endereço de e-mail a ser validado.
 * @returns {boolean} true quando o formato é válido; caso contrário, false.
 * Não realiza operações externas nem lança erros próprios.
 */
function emailValido(email) {
  return /^\S+@\S+\.\S+$/.test(email);
}

/**
 * Gera um token JWT e os dados públicos do usuário autenticado.
 *
 * O token contém apenas os dados necessários para identificar o usuário
 * e aplicar as permissões correspondentes ao seu papel.
 *
 * @param {object} usuario - Usuário autenticado, retornado pelo repositório.
 * @returns {{token: string, usuario: object}} Token e dados públicos do usuário.
 * @throws {Error} Erros de configuração ou assinatura do token JWT.
 */
function gerarSessao(usuario) {
  const token = jwt.sign(
    {
      id: usuario.id,
      nome: usuario.nome,
      papel: usuario.papel
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );

  return {
    token,
    usuario: {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel
    }
  };
}

/**
 * Autentica um usuário usando e-mail e senha.
 *
 * A senha informada é comparada com o hash armazenado no banco,
 * sem recuperar ou armazenar a senha original.
 *
 * @param {{email: string, senha: string}} dados - Credenciais recebidas.
 * @returns {{token: string, usuario: object}} Sessão autenticada.
 * @throws {Error} 400 quando os dados são inválidos.
 * @throws {Error} 401 quando o e-mail ou a senha estão incorretos.
 * @throws {Error} Erros inesperados do banco, bcrypt ou geração do JWT.
 */
function login(dados) {
  const email = String(dados.email || '').trim();
  const senha = String(dados.senha || '');

  if (!emailValido(email) || senha.length < 1) {
    throw criarErro(400, 'Informe e-mail e senha válidos.');
  }

  const usuario = repository.buscarPorEmail(email);

  if (!usuario || !bcrypt.compareSync(senha, usuario.senha_hash)) {
    throw criarErro(401, 'E-mail ou senha incorretos.');
  }

  return gerarSessao(usuario);
}

/**
 * Registra um novo usuário com o papel OPERADOR.
 *
 * Valida os dados recebidos e utiliza bcrypt para armazenar somente
 * o hash da senha, evitando guardar a senha original no banco.
 *
 * @param {{nome: string, email: string, senha: string}} dados
 * Nome, e-mail e senha informados no cadastro.
 * @returns {{token: string, usuario: object}} Sessão do usuário criado.
 * @throws {Error} 400 quando os dados não atendem às validações.
 * @throws {Error} 409 quando o e-mail já está cadastrado.
 * @throws {Error} Erros inesperados do bcrypt, banco ou geração do JWT.
 */
function registrar(dados) {
  const nome = String(dados.nome || '').trim();
  const email = String(dados.email || '').trim();
  const senha = String(dados.senha || '');

  if (
    nome.length < 2 ||
    nome.length > 100 ||
    !emailValido(email) ||
    senha.length < 8
  ) {
    throw criarErro(
      400,
      'Informe nome, e-mail válido e senha com pelo menos 8 caracteres.'
    );
  }

  const senhaHash = bcrypt.hashSync(senha, 10);

  try {
    const usuario = repository.criar({ nome, email, senhaHash });
    return gerarSessao(usuario);
  } catch (erro) {
    if (
      erro.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      String(erro.message).includes('usuarios.email')
    ) {
      throw criarErro(409, 'Este e-mail já está cadastrado.');
    }

    throw erro;
  }
}

module.exports = {
  login,
  registrar
};
