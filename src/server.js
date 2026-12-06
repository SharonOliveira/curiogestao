/**
 * Inicializa o servidor HTTP do CurióGestão.
 * Camada: inicialização. A porta pode ser configurada pelo arquivo .env.
 */
const app=require('./app');const config=require('./config/env');require('./database/db');
app.listen(config.port,()=>console.log(`CurióGestão disponível em http://localhost:${config.port}`));
