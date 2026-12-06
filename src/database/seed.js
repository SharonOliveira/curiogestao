/**
 * Insere usuários e aves fictícias para demonstração e avaliação.
 * Camada: dados/seed. As senhas são armazenadas somente em hash bcrypt.
 */
const bcrypt = require('bcryptjs');
const db = require('./db');

const inserirUsuario = db.prepare(`INSERT OR IGNORE INTO usuarios (nome,email,senha_hash,papel) VALUES (?,?,?,?)`);
inserirUsuario.run('Administrador do Criatório', 'admin@curiogestao.local', bcrypt.hashSync('Admin@123', 10), 'ADMIN');
inserirUsuario.run('Operador do Criatório', 'operador@curiogestao.local', bcrypt.hashSync('Operador@123', 10), 'OPERADOR');

const existe = db.prepare('SELECT COUNT(*) AS total FROM aves').get().total;
if (!existe) {
  const inserirAve = db.prepare(`INSERT INTO aves (nome,anilha,tipo_anilha,apelido,nome_cientifico,sexo,data_nascimento,origem,ctf,status,pertence_plantel) VALUES (@nome,@anilha,@tipo_anilha,@apelido,@nome_cientifico,@sexo,@data_nascimento,@origem,@ctf,@status,@pertence_plantel)`);
  const aves = [
    {nome:'Curió Exemplo 01',anilha:'IBAMA-DEMO-001',tipo_anilha:'IBAMA',apelido:'Rei',nome_cientifico:'Sporophila angolensis',sexo:'MACHO',data_nascimento:'2023-08-10',origem:'CRIATORIO',ctf:'CTF-DEMO',status:'ATIVO',pertence_plantel:1},
    {nome:'Curió Exemplo 02',anilha:'IBAMA-DEMO-002',tipo_anilha:'IBAMA',apelido:'Princesa',nome_cientifico:'Sporophila angolensis',sexo:'FEMEA',data_nascimento:'2023-09-15',origem:'TERCEIROS',ctf:'CTF-DEMO',status:'ATIVO',pertence_plantel:1},
    {nome:'Ancestral Externo',anilha:'EXT-DEMO-003',tipo_anilha:'PERSONALIZADA',apelido:'Avô',nome_cientifico:'Sporophila angolensis',sexo:'MACHO',data_nascimento:'2020-02-01',origem:'TERCEIROS',ctf:'',status:'ATIVO',pertence_plantel:0}
  ];
  const ids = aves.map(a => inserirAve.run(a).lastInsertRowid);
  const atualizar = db.prepare('UPDATE aves SET pai_id = ? WHERE id = ?');
  atualizar.run(ids[2], ids[0]);
}
console.log('Seed concluído. Usuários: admin@curiogestao.local / Admin@123; operador@curiogestao.local / Operador@123');
db.close();
