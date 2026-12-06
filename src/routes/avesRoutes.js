/**
 * Rotas REST para cadastro, consulta, edição e exclusão de aves.
 * Camada: HTTP. Regras ficam no serviço; exclusão e movimentações exigem papel administrativo.
 */
const router=require('express').Router();const service=require('../services/avesService');const {autenticar,permitir}=require('../middlewares/auth');
router.use(autenticar);
router.get('/',(req,res)=>res.json({dados:service.listar(req.usuario)}));
router.get('/indicadores',(req,res)=>res.json(service.indicadores()));
// IDOR: além de autenticar, confere se o cadastro pertence ao usuário ou é um registro compartilhado do plantel.
router.get('/:id/genealogia',(req,res)=>{const a=service.buscarPorId(Number(req.params.id));if(!a)return res.status(404).json({erro:'Ave não encontrada.'});if(req.usuario.papel!=='ADMIN'&&a.criado_por!==null&&a.criado_por!==req.usuario.id)return res.status(403).json({erro:'Você não pode acessar o cadastro de outra pessoa.'});res.json(service.genealogia(Number(req.params.id)));});
// O ID da URL não concede acesso por si só; o dono do cadastro é conferido no servidor.
router.get('/:id',(req,res)=>{const a=service.buscarPorId(Number(req.params.id));if(!a)return res.status(404).json({erro:'Ave não encontrada.'});if(req.usuario.papel!=='ADMIN'&&a.criado_por!==null&&a.criado_por!==req.usuario.id)return res.status(403).json({erro:'Você não pode acessar o cadastro de outra pessoa.'});res.json(a);});
router.post('/',(req,res)=>res.status(201).json(service.criar(req.body||{},req.usuario)));
router.put('/:id',(req,res)=>{const a=service.buscarPorId(Number(req.params.id));if(!a)return res.status(404).json({erro:'Ave não encontrada.'});if(req.usuario.papel!=='ADMIN'&&a.criado_por!==null&&a.criado_por!==req.usuario.id)return res.status(403).json({erro:'Você não pode alterar o cadastro de outra pessoa.'});res.json(service.atualizar(Number(req.params.id),req.body||{},req.usuario));});
router.delete('/:id',permitir('ADMIN'),(req,res)=>{service.excluir(Number(req.params.id));res.status(204).end();});
module.exports=router;
