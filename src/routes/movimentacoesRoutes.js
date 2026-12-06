/**
 * Rotas REST do histórico de movimentações.
 * Camada: HTTP. A identidade do responsável é extraída do JWT verificado pelo middleware.
 */
const router=require('express').Router();const service=require('../services/movimentacoesService');const {autenticar,permitir}=require('../middlewares/auth');
router.use(autenticar);router.get('/',(req,res)=>res.json({dados:service.listar()}));router.post('/',permitir('ADMIN'),(req,res)=>res.status(201).json(service.criar(req.body||{},req.usuario.id)));module.exports=router;
