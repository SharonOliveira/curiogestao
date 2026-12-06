/**
 * Configura a aplicação Express, middlewares de segurança e rotas REST.
 * Camada: aplicação HTTP. O frontend estático é servido pelo próprio Express conforme o enunciado.
 */
const express=require('express');const helmet=require('helmet');const cors=require('cors');const path=require('node:path');const config=require('./config/env');const {tratarErros}=require('./middlewares/erros');
const app=express();
// Helmet reduz a superfície de ataque com cabeçalhos HTTP e política de conteúdo.
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","data:"]}}}));
// CORS permite somente a origem configurada; a aplicação é servida pelo próprio Express.
app.use(cors({origin:config.corsOrigin}));app.use(express.json({limit:'100kb'}));app.use(express.static(path.join(__dirname,'..','public')));
app.get('/api/health',(req,res)=>res.json({status:'ok',sistema:'CurióGestão'}));
app.use('/api/auth',require('./routes/authRoutes'));app.use('/api/aves',require('./routes/avesRoutes'));app.use('/api/reproducoes',require('./routes/reproducoesRoutes'));app.use('/api/movimentacoes',require('./routes/movimentacoesRoutes'));
app.use((req,res)=>res.status(404).json({erro:'Rota não encontrada.'}));app.use(tratarErros);
module.exports=app;
