/**
 * Rotas de cadastro, login e consulta da sessão atual.
 * Camada: HTTP. Encaminha as operações de autenticação ao serviço.
 */

const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const authService = require('../services/authService');
const { autenticar } = require('../middlewares/auth');

// Limita tentativas por IP para reduzir ataques de força bruta.
const limitarLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { erro: 'Muitas tentativas. Aguarde 15 minutos.' }
});

// Limita criação automatizada de contas públicas.
const limitarCadastro = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: 'Muitas tentativas de cadastro. Tente novamente mais tarde.'
  }
});

/**
 * Autentica um usuário e retorna seu token de acesso.
 */
router.post('/login', limitarLogin, (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object'
      ? req.body
      : {};

    const sessao = authService.login(body);
    return res.status(200).json(sessao);
  } catch (erro) {
    return next(erro);
  }
});

/**
 * Registra um novo usuário com papel OPERADOR.
 */
router.post('/register', limitarCadastro, (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object'
      ? req.body
      : {};

    const sessao = authService.registrar(body);
    return res.status(201).json(sessao);
  } catch (erro) {
    return next(erro);
  }
});

/**
 * Consulta a identidade associada ao token JWT.
 */
router.get('/me', autenticar, (req, res) => {
  return res.status(200).json({ usuario: req.usuario });
});

module.exports = router;