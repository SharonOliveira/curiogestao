/**
 * Configura a aplicaÃ§Ã£o Express, middlewares de seguranÃ§a e rotas REST.
 * Camada: aplicaÃ§Ã£o HTTP. O frontend estÃ¡tico Ã© servido pelo prÃ³prio Express conforme o enunciado.
 */
const express=require('express');const helmet=require('helmet');const cors=require('cors');const path=require('node:path');const config=require('./config/env');const {tratarErros}=require('./middlewares/erros');
const app=express();
// Helmet reduz a superfÃ­cie de ataque com cabeÃ§alhos HTTP e polÃ­tica de conteÃºdo.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:"]
    }
  }
}));
// CORS permite somente a origem configurada; a aplicaÃ§Ã£o Ã© servida pelo prÃ³prio Express.
app.use(cors({origin:config.corsOrigin}));app.use(express.json({limit:'100kb'}));app.use(express.static(path.join(__dirname,'..','public')));
app.get('/api/health',(req,res)=>res.json({status:'ok',sistema:'CuriÃ³GestÃ£o'}));
app.use('/api/auth',require('./routes/authRoutes'));app.use('/api/aves',require('./routes/avesRoutes'));app.use('/api/reproducoes',require('./routes/reproducoesRoutes'));app.use('/api/movimentacoes',require('./routes/movimentacoesRoutes'));
app.use((req,res)=>res.status(404).json({erro:'Rota nÃ£o encontrada.'}));app.use(tratarErros);
module.exports=app;

