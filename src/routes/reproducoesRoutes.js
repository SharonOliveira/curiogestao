/**
 * Rotas REST dos cruzamentos e vínculos de filhotes.
 * Camada: HTTP. O serviço valida o casal e os vínculos; o limite anual de nascimentos é aplicado no cadastro de aves.
 */
const router=require('express').Router();const service=require('../services/reproducoesService');const {autenticar}=require('../middlewares/auth');
router.use(autenticar);router.get('/',(req,res)=>res.json({dados:service.listar(req.usuario)}));router.post('/',(req,res)=>res.status(201).json(service.criar(req.body||{},req.usuario)));router.post('/:id/filhotes',(req,res)=>res.status(201).json(service.adicionarFilhote(Number(req.params.id),Number((req.body||{}).ave_id),req.usuario)));router.patch('/:id/nascimento',(req,res)=>res.json(service.atualizarNascimento(Number(req.params.id),String((req.body||{}).data_nascimento||''),req.usuario)));module.exports=router;
