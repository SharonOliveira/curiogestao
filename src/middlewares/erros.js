/**
 * Centraliza erros inesperados e erros de regra de negócio.
 * Camada: middleware HTTP. Evita expor detalhes internos do banco ao cliente.
 */
function tratarErros(err,req,res,next){if(res.headersSent)return next(err);const status=err.status|| (err.code==='SQLITE_CONSTRAINT_UNIQUE'?409:500);if(status>=500)console.error(err);res.status(status).json({erro:status>=500?'Erro interno do servidor.':err.message});}
module.exports={tratarErros};
