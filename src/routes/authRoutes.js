/**
 * Rotas públicas de autenticação e consulta da sessão atual.
 * Camada: HTTP. Senhas nunca são comparadas em texto puro; JWT carrega identidade e papel.
 */
const router=require('express').Router();const bcrypt=require('bcryptjs');const jwt=require('jsonwebtoken');const db=require('../database/db');const config=require('../config/env');const {autenticar}=require('../middlewares/auth');const rateLimit=require('express-rate-limit');
// Limita tentativas por IP para reduzir ataques de força bruta contra senhas.
const limitarLogin=rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:true,legacyHeaders:false,message:{erro:'Muitas tentativas. Aguarde 15 minutos.'}});
router.post('/login',limitarLogin,(req,res,next)=>{try{const body=req.body&&typeof req.body==='object'?req.body:{};const email=String(body.email||'').trim(),senha=String(body.senha||'');if(!/^\S+@\S+\.\S+$/.test(email)||senha.length<1)return res.status(400).json({erro:'Informe e-mail e senha válidos.'});const u=db.prepare('SELECT * FROM usuarios WHERE email=?').get(email);if(!u||!bcrypt.compareSync(senha,u.senha_hash))return res.status(401).json({erro:'E-mail ou senha incorretos.'});const token=jwt.sign({id:u.id,nome:u.nome,papel:u.papel},config.jwtSecret,{expiresIn:config.jwtExpiresIn});res.json({token,usuario:{id:u.id,nome:u.nome,email:u.email,papel:u.papel}});}catch(e){next(e);}});

// Limita criação automatizada de contas públicas.
const limitarCadastro=rateLimit({windowMs:60*60*1000,limit:5,standardHeaders:true,legacyHeaders:false,message:{erro:'Muitas tentativas de cadastro. Tente novamente mais tarde.'}});
router.post('/register',limitarCadastro,(req,res,next)=>{try{const body=req.body&&typeof req.body==='object'?req.body:{};const nome=String(body.nome||'').trim(),email=String(body.email||'').trim(),senha=String(body.senha||'');if(nome.length<2||nome.length>100||!/^\S+@\S+\.\S+$/.test(email)||senha.length<8)return res.status(400).json({erro:'Informe nome, e-mail válido e senha com pelo menos 8 caracteres.'});const hash=bcrypt.hashSync(senha,10);const result=db.prepare('INSERT INTO usuarios (nome,email,senha_hash,papel) VALUES (?,?,?,?)').run(nome,email,hash,'OPERADOR');const usuario={id:Number(result.lastInsertRowid),nome,email,papel:'OPERADOR'};const token=jwt.sign({id:usuario.id,nome,papel:usuario.papel},config.jwtSecret,{expiresIn:config.jwtExpiresIn});res.status(201).json({token,usuario});}catch(e){if(String(e.message).includes('usuarios.email'))return res.status(409).json({erro:'Este e-mail já está cadastrado.'});next(e);}});

router.get('/me',autenticar,(req,res)=>res.json({usuario:req.usuario}));
module.exports=router;
