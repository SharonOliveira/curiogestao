# CurióGestão

Sistema web para gerenciamento de um criatório de curiós. Permite cadastrar aves e seus dados de identificação, registrar anilhas IBAMA ou personalizadas, acompanhar relações de pai e mãe em até cinco gerações, registrar cruzamentos e filhotes e manter o histórico de transferências, fugas e falecimentos. **Regra principal:** o servidor não permite ultrapassar 100 aves ativas no plantel nem registrar mais de 35 filhotes nascidos no criatório no mesmo ano civil (ano da data de nascimento). A anilha é única no banco de dados.

## Atores e casos de uso

- **ADMIN (administrador):** gerencia aves, registra reproduções e movimentações, consulta indicadores e pode excluir cadastros sem vínculos.
- **OPERADOR:** cadastra e atualiza aves próprias, consulta aves compartilhadas do plantel, genealogia, reprodução e histórico de movimentações. Não pode excluir aves nem registrar movimentações.
- O sistema foi pensado inicialmente para um criatório com um responsável, mas mantém dois papéis para demonstrar autorização por função na AP2.

## Tecnologias

- Node.js + Express (API REST e servidor do frontend)
- SQLite + better-sqlite3
- HTML, CSS e JavaScript (DOM e `fetch`)
- bcryptjs, JWT, Helmet, CORS restrito e express-rate-limit

## Requisitos

- Node.js 20 ou superior (recomendado Node.js 22 LTS)
- npm

## Instalação e execução

1. Clone o repositório e entre na pasta:

   ```bash
   git clone https://github.com/SharonOliveira/curiogestao.git
   cd curiogestao
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

3. Copie `.env.example` para `.env` e configure os valores:

   ```env
   PORT=3000
   JWT_SECRET=coloque_uma_chave_aleatoria_longa
   JWT_EXPIRES_IN=8h
   DB_FILE=./data/curiogestao.db
   CORS_ORIGIN=http://localhost:3000
   ```

4. Crie os usuários e dados demonstrativos:

   ```bash
   npm run seed
   ```

5. Inicie o sistema:

   ```bash
   npm start
   ```

6. Acesse http://localhost:3000.

O banco SQLite é criado automaticamente em `data/curiogestao.db`. Para desenvolvimento, use `npm run dev`.

## Usuários de demonstração

| Papel | E-mail | Senha |
|---|---|---|
| Administrador | `admin@curiogestao.local` | `Admin@123` |
| Operador | `operador@curiogestao.local` | `Operador@123` |

Troque as credenciais e a chave JWT antes de qualquer uso real. Os usuários de demonstração são criados pelo seed.

## Variáveis de ambiente

| Variável | Finalidade |
|---|---|
| `PORT` | Porta HTTP (padrão 3000) |
| `JWT_SECRET` | Segredo de assinatura dos tokens JWT |
| `JWT_EXPIRES_IN` | Validade do token (padrão 8h) |
| `DB_FILE` | Caminho do arquivo SQLite |
| `CORS_ORIGIN` | Origem permitida pelo CORS |

## Contrato da API

Todas as rotas abaixo, exceto login, cadastro e health, exigem `Authorization: Bearer <token>`.

| Método | Rota | Status possíveis | Papel |
|---|---|---|---|
| GET | `/api/health` | 200 | Público |
| POST | `/api/auth/login` | 200, 400, 401, 429 | Público |
| POST | `/api/auth/register` | 201, 400, 409, 429 | Público (cria somente OPERADOR) |
| GET | `/api/auth/me` | 200, 401 | ADMIN, OPERADOR |
| GET | `/api/aves` | 200, 401 | ADMIN, OPERADOR (escopo de acesso) |
| GET | `/api/aves/indicadores` | 200, 401 | ADMIN, OPERADOR |
| GET | `/api/aves/:id` | 200, 401, 403, 404 | ADMIN ou dono/registro compartilhado |
| GET | `/api/aves/:id/genealogia` | 200, 401, 403, 404 | ADMIN ou dono/registro compartilhado |
| POST | `/api/aves` | 201, 400, 403, 409 | ADMIN, OPERADOR |
| PUT | `/api/aves/:id` | 200, 400, 401, 403, 404, 409 | ADMIN ou dono |
| DELETE | `/api/aves/:id` | 204, 401, 403, 404, 409 | ADMIN |
| GET | `/api/reproducoes` | 200, 401 | ADMIN, OPERADOR |
| POST | `/api/reproducoes` | 201, 400, 401, 403 | ADMIN, OPERADOR |
| POST | `/api/reproducoes/:id/filhotes` | 201, 400, 401, 403, 404, 409 | ADMIN, dono do registro |
| PATCH | `/api/reproducoes/:id/nascimento` | 200, 400, 401, 403, 404 | ADMIN, dono do registro |
| GET | `/api/movimentacoes` | 200, 401 | ADMIN, OPERADOR |
| POST | `/api/movimentacoes` | 201, 400, 401, 403, 404, 409 | ADMIN |

### Exemplos de dados

Cadastro de usuário (`POST /api/auth/register`): `{"nome":"Nome","email":"pessoa@exemplo.com","senha":"SenhaForte123"}`. O cadastro público sempre cria o papel OPERADOR; não é possível promover a própria conta a ADMIN.

Cadastro de ave (`POST /api/aves`):

```json
{
  "nome": "Curió Exemplo",
  "anilha": "IBAMA-000123",
  "tipo_anilha": "IBAMA",
  "apelido": "Rei",
  "nome_cientifico": "Sporophila angolensis",
  "sexo": "MACHO",
  "data_nascimento": "2024-08-10",
  "origem": "CRIATORIO",
  "ctf": "REGISTRO-CTF",
  "pai_id": null,
  "mae_id": null,
  "pertence_plantel": true
}
```

Registro de cruzamento (`POST /api/reproducoes`):

```json
{"macho_id":1,"femea_id":2,"data_cruzamento":"2026-08-10","data_nascimento":"2026-09-02"}
```

Se a data de nascimento ainda não for conhecida no dia do cruzamento, registre-a depois pelo botão “Informar nascimento”. Depois de cadastrar a ave filhote, vincule-a em `POST /api/reproducoes/:id/filhotes` com `{ "ave_id": 3 }`.

## Modelo de dados

- `usuarios`: usuários, e-mail único, hash da senha e papel.
- `aves`: identificação, anilha única, sexo, nascimento, origem, CTF, situação, responsável pelo cadastro e referências autorrelacionadas `pai_id` e `mae_id`.
- `reproducoes`: casal, data do cruzamento, data de nascimento, temporada de referência (ano do cruzamento; usada no histórico, não no limite anual de filhotes) e responsável pelo registro.
- `filhotes`: relaciona uma ave a uma reprodução; `ave_id` é UNIQUE para evitar vínculo duplicado.
- `movimentacoes`: histórico de transferência, falecimento ou fuga, com usuário responsável.

**Restrições e regras:** PK em todas as tabelas; FKs em todos os relacionamentos; `NOT NULL` nos dados obrigatórios; `UNIQUE` em e-mail, anilha e ave vinculada a reprodução; `CHECK` para sexo, tipo de anilha, origem, situação e tipo de movimentação. A anilha única é garantida pelo SQLite, inclusive em requisições simultâneas. A genealogia utiliza autorrelacionamento na tabela `aves` e consulta recursiva limitada a cinco gerações de ancestrais.

## Regras de negócio e localização no código

| Regra | Implementação |
|---|---|
| Anilha não pode repetir | `src/database/db.js` (UNIQUE) e `src/services/avesService.js` |
| Limite de 100 aves ativas pertencentes ao plantel | `src/services/avesService.js` (transação) |
| Até 35 filhotes nascidos no criatório por ano civil de nascimento | `src/services/avesService.js` e `src/repositories/avesRepository.js` (contagem e inclusão na mesma transação) |
| Pai deve ser macho e mãe fêmea; não podem ser a mesma ave | `src/services/avesService.js` |
| Ave não pode ser seu próprio ascendente; ciclos genealógicos são bloqueados na edição | `src/database/db.js` e `src/services/avesService.js` |
| Casal deve conter macho e fêmea distintos | `src/services/reproducoesService.js` |
| Ave só recebe uma movimentação de saída | `src/services/movimentacoesService.js` |
| Somente ADMIN pode registrar movimentações; ADMIN e OPERADOR podem consultar o histórico | `src/routes/movimentacoesRoutes.js` |
| Movimentações registram transferência, fuga ou falecimento e atualizam a situação da ave | `src/services/movimentacoesService.js` |
| Ave com histórico/relacionamentos não pode ser apagada | FK `ON DELETE RESTRICT` e `src/services/avesService.js` |

## Segurança

- Senhas armazenadas com hash bcrypt: `src/services/authService.js` e `src/database/seed.js`.
- JWT com expiração e papel: `src/services/authService.js` e `src/middlewares/auth.js`.
- Rotas protegidas por autenticação e autorização por papel: `src/middlewares/auth.js` e arquivos em `src/routes/`.
- Verificação de propriedade dos cadastros por `criado_por` para evitar IDOR em leitura/edição de aves e reprodução: `src/routes/avesRoutes.js` e `src/repositories/avesRepository.js`.
- Helmet para cabeçalhos de segurança: `src/app.js`.
- Limite de tentativas de login: `src/routes/authRoutes.js`.
- CORS limitado à origem configurada: `src/app.js`.
- Consultas SQL parametrizadas: arquivos `src/repositories/`.
- Frontend usa `textContent` para inserir dados externos e bloqueia duplo envio desabilitando o botão: `public/js/app.js`.
- Segredos ficam no `.env`, ignorado pelo Git; `.env.example` documenta as chaves sem valores.

## Testes

Execute `npm test`. O conjunto de testes automatizados cobre health check, cadastro e login, CRUD de aves, duplicidade de anilha, genealogia, IDOR, limite de filhotes, limite de aves, reprodução, movimentação e controle de papel. Também faça a validação manual no navegador: login, CRUD de aves, genealogia, cruzamento, vínculo de filhote e movimentação.

## Limitações conhecidas

- A temporada de reprodução é considerada o ano civil da data do cruzamento; confirme se o criatório utiliza outro período de temporada.
- O limite de 100 considera aves com situação ATIVO e `pertence_plantel=1`; ancestrais externos podem ser cadastrados sem integrar o plantel.
- O limite de 35 considera todos os registros com origem CRIATORIO e data de nascimento no mesmo ano civil, mesmo que a ave depois seja transferida, fuja ou faleça. A verificação acontece na mesma transação da inserção, evitando que duas requisições simultâneas ultrapassem o teto. A data de nascimento é obrigatória para aves nascidas no criatório; o vínculo com a reprodução documenta o casal, mas não é usado para contornar o limite.
- Não há fotos, módulo de cantos, vendas, controle de ovos/postura detalhado, exportação ou integração com sistemas oficiais.
- A árvore genealógica apresenta dados que tenham sido cadastrados; não inventa informações ausentes.
- O sistema é um apoio administrativo e não substitui registros, autorizações ou obrigações legais aplicáveis ao criatório.
- O seed cria dados fictícios para demonstração; remova-os antes de usar dados reais.
