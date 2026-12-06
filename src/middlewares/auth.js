/**
 * Verifica o JWT e controla acesso por papel.
 * Camada: middleware HTTP. O ID do usuário vem exclusivamente do token, nunca do corpo da requisição.
 */
const jwt=require('jsonwebtoken');const config=require('../config/env');
/** Autentica requisição pelo token Bearer. @param {object} req @param {object} res @param {Function} next */
function autenticar(req,res,next){const h=req.headers.authorization||'';const token=h.startsWith('Bearer ')?h.slice(7):null;if(!token)return res.status(401).json({erro:'Autenticação necessária.'});try{req.usuario=jwt.verify(token,config.jwtSecret);next();}catch{return res.status(401).json({erro:'Token inválido ou expirado.'});}}
/** Restringe rota aos papéis informados. @param {...string} papeis Papéis permitidos. @returns {Function} Middleware de autorização. */
function permitir(...papeis){return(req,res,next)=>{if(!req.usuario||!papeis.includes(req.usuario.papel))return res.status(403).json({erro:'Você não tem permissão para esta operação.'});next();};}
module.exports={autenticar,permitir};
