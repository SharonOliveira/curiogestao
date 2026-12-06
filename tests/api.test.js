/**
 * Testes de integração da API: autenticação, cadastro, restrições e autorização.
 * Camada: testes. Usa banco temporário para não alterar dados reais do criatório.
 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const os=require('node:os');
process.env.DB_FILE=path.join(os.tmpdir(),`curiogestao-test-${process.pid}.db`);
process.env.JWT_SECRET='chave-de-teste-nao-usar-em-producao';
process.env.CORS_ORIGIN='http://localhost:3000';
const request=require('supertest');
const bcrypt=require('bcryptjs');
const app=require('../src/app');
const db=require('../src/database/db');

test('API do CurióGestão: autenticação, aves, anilha única, genealogia e papéis',async()=>{
  const inserir=db.prepare('INSERT INTO usuarios (nome,email,senha_hash,papel) VALUES (?,?,?,?)');
  const admin=Number(inserir.run('Admin Teste','admin@test.local',bcrypt.hashSync('Admin@123',4),'ADMIN').lastInsertRowid);
  inserir.run('Operador Teste','operador@test.local',bcrypt.hashSync('Operador@123',4),'OPERADOR');
  const health=await request(app).get('/api/health');assert.equal(health.status,200);assert.equal(health.body.status,'ok');
  const login=await request(app).post('/api/auth/login').send({email:'admin@test.local',senha:'Admin@123'});assert.equal(login.status,200);assert.ok(login.body.token);
  const operadorLogin=await request(app).post('/api/auth/login').send({email:'operador@test.local',senha:'Operador@123'});assert.equal(operadorLogin.status,200);
  const cadastro=await request(app).post('/api/auth/register').send({nome:'Novo Operador',email:'novo@test.local',senha:'SenhaNova123'});assert.equal(cadastro.status,201);assert.equal(cadastro.body.usuario.papel,'OPERADOR');
  const cadastroDuplicado=await request(app).post('/api/auth/register').send({nome:'Novo Operador',email:'novo@test.local',senha:'SenhaNova123'});assert.equal(cadastroDuplicado.status,409);
  const auth={Authorization:`Bearer ${login.body.token}`};const operadorAuth={Authorization:`Bearer ${operadorLogin.body.token}`};
  const pai=await request(app).post('/api/aves').set(auth).send({nome:'Pai teste',anilha:'TESTE-001',tipo_anilha:'IBAMA',sexo:'MACHO',origem:'CRIATORIO',data_nascimento:'2023-08-10',pertence_plantel:true});assert.equal(pai.status,201);
  const mae=await request(app).post('/api/aves').set(auth).send({nome:'Mãe teste',anilha:'TESTE-002',tipo_anilha:'PERSONALIZADA',sexo:'FEMEA',origem:'TERCEIROS',pertence_plantel:true});assert.equal(mae.status,201);
  const filhote=await request(app).post('/api/aves').set(auth).send({nome:'Filhote teste',anilha:'TESTE-003',tipo_anilha:'IBAMA',sexo:'MACHO',origem:'CRIATORIO',data_nascimento:'2026-09-02',pai_id:pai.body.id,mae_id:mae.body.id,pertence_plantel:true});assert.equal(filhote.status,201);
  const duplicada=await request(app).post('/api/aves').set(auth).send({nome:'Duplicada',anilha:'TESTE-003',tipo_anilha:'IBAMA',sexo:'MACHO',origem:'CRIATORIO',data_nascimento:'2026-09-03'});assert.equal(duplicada.status,409);
  const updatePai=await request(app).put(`/api/aves/${pai.body.id}`).set(auth).send({nome:'Pai teste atualizado',anilha:'TESTE-001',tipo_anilha:'IBAMA',sexo:'MACHO',origem:'CRIATORIO',data_nascimento:'2023-08-10',pertence_plantel:true});assert.equal(updatePai.status,200);
  const tree=await request(app).get(`/api/aves/${filhote.body.id}/genealogia`).set(auth);assert.equal(tree.status,200);assert.equal(tree.body.pai.id,pai.body.id);assert.equal(tree.body.mae.id,mae.body.id);
  const operadorGet=await request(app).get(`/api/aves/${filhote.body.id}`).set(operadorAuth);assert.equal(operadorGet.status,403);
  const operadorAve=await request(app).post('/api/aves').set(operadorAuth).send({nome:'Ave do operador',anilha:'OPER-001',tipo_anilha:'PERSONALIZADA',sexo:'FEMEA',origem:'TERCEIROS'});assert.equal(operadorAve.status,201);
  assert.equal((await request(app).get(`/api/aves/${operadorAve.body.id}`).set(operadorAuth)).status,200);
  const operadorDelete=await request(app).delete(`/api/aves/${pai.body.id}`).set(operadorAuth);assert.equal(operadorDelete.status,403);
  const cruzamento=await request(app).post('/api/reproducoes').set(auth).send({macho_id:pai.body.id,femea_id:mae.body.id,data_cruzamento:'2026-08-01'});assert.equal(cruzamento.status,201);
  const nascimento=await request(app).patch(`/api/reproducoes/${cruzamento.body.id}/nascimento`).set(auth).send({data_nascimento:'2026-09-01'});assert.equal(nascimento.status,200);
  const nascimentoIdor=await request(app).patch(`/api/reproducoes/${cruzamento.body.id}/nascimento`).set(operadorAuth).send({data_nascimento:'2026-09-01'});assert.equal(nascimentoIdor.status,403);
  const vinculo=await request(app).post(`/api/reproducoes/${cruzamento.body.id}/filhotes`).set(auth).send({ave_id:filhote.body.id});assert.equal(vinculo.status,201);
  const idorReproducao=await request(app).post(`/api/reproducoes/${cruzamento.body.id}/filhotes`).set(operadorAuth).send({ave_id:filhote.body.id});assert.equal(idorReproducao.status,403);
  for(let i=0;i<34;i++){const bird=await request(app).post('/api/aves').set(auth).send({nome:`Filhote ${i+2}`,anilha:`TEMP-${String(i+2).padStart(3,'0')}`,tipo_anilha:'PERSONALIZADA',sexo:'NAO_INFORMADO',origem:'CRIATORIO',data_nascimento:'2026-09-02',pai_id:pai.body.id,mae_id:mae.body.id});assert.equal(bird.status,201);const link=await request(app).post(`/api/reproducoes/${cruzamento.body.id}/filhotes`).set(auth).send({ave_id:bird.body.id});assert.equal(link.status,201);}
  const bird36=await request(app).post('/api/aves').set(auth).send({nome:'Filhote 36',anilha:'TEMP-036',tipo_anilha:'PERSONALIZADA',sexo:'NAO_INFORMADO',origem:'CRIATORIO',data_nascimento:'2026-09-02',pai_id:pai.body.id,mae_id:mae.body.id});assert.equal(bird36.status,409);
  const movimentacaoOperador=await request(app).post('/api/movimentacoes').set(operadorAuth).send({ave_id:filhote.body.id,tipo:'FUGA',data_evento:'2026-09-10'});assert.equal(movimentacaoOperador.status,403);
  const movimentacaoAdmin=await request(app).post('/api/movimentacoes').set(auth).send({ave_id:operadorAve.body.id,tipo:'TRANSFERENCIA',data_evento:'2026-09-11'});assert.equal(movimentacaoAdmin.status,201);assert.equal(movimentacaoAdmin.body.status,'TRANSFERIDO');
  const externo=await request(app).post('/api/aves').set(auth).send({nome:'Ancestral externo',anilha:'EXT-001',tipo_anilha:'PERSONALIZADA',sexo:'MACHO',origem:'TERCEIROS',pertence_plantel:false});assert.equal(externo.status,201);
  assert.equal((await request(app).delete(`/api/aves/${externo.body.id}`).set(auth)).status,204);
  for(let i=0;i<63;i++){const bird=await request(app).post('/api/aves').set(auth).send({nome:`Ave limite ${i+1}`,anilha:`LIM-${String(i+1).padStart(3,'0')}`,tipo_anilha:'PERSONALIZADA',sexo:'NAO_INFORMADO',origem:'TERCEIROS'});assert.equal(bird.status,201);}
  const limitePlantel=await request(app).post('/api/aves').set(auth).send({nome:'Ave excedente',anilha:'LIM-EXTRA',tipo_anilha:'PERSONALIZADA',sexo:'NAO_INFORMADO',origem:'TERCEIROS'});assert.equal(limitePlantel.status,409);
  const listagem=await request(app).get('/api/aves').set(auth);assert.equal(listagem.status,200);assert.equal(listagem.body.dados.length,101);
  db.close();
});
