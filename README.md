# ConectaDoa — PIE II
Lucas Gomes Mendonça Chagas · Análise e Desenvolvimento de Sistemas · UNIMAR

Protótipo acadêmico de gestão de doações para a ONG fictícia ConectaDoa, conforme Documento de Visão do PIE I. Contém frontend JavaScript Vanilla (exigência da Atividade 1), API Express e MySQL 8.0.16+.

## Como executar
1. Instale Node.js 22.12+ e Vite+ (`vp`), Git e MySQL 8.0.16+.
2. Abra a pasta do projeto e execute `vp install`.
3. No MySQL Workbench ou console MySQL, execute `database/schema.sql` duas vezes (apaga e recria o banco; apenas desenvolvimento) e depois `database/seed.sql` uma vez.
4. Copie `.env.example` para `.env`, configure DB_USER/DB_PASSWORD e preencha JWT_SECRET com um segredo aleatório de pelo menos 32 caracteres. Exemplo para gerar: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
5. Terminal 1: `vp run api`. Terminal 2: `vp dev`.
6. Abra http://localhost:5173. A rota pública `/api/health` verifica o processo Express, não a conexão MySQL.
7. Login de demonstração: `coordenador@exemplo.com` / `conectadoa123`. Somente dados fictícios; não utilize em produção.

## Escopo implementado no código
- GET /api/health; status e data/hora na página.
- Login JWT, senha bcrypt, autorização de cadastros e edição por perfil; token em memória.
- Cadastro, edição, listagem e inativação de doadores; cadastro, edição e listagem de beneficiários.
- Doações com múltiplos itens, validade e status; entregas concluídas com múltiplos itens.
- Entrada e baixa de estoque na mesma transação dos registros, com bloqueio de saldo negativo.
- Consulta por nome/categoria e históricos de movimentações.

## Decisões e limites
- O PIE I propôs React, mas a Atividade 1 exige Vanilla JavaScript.
- Nove entidades do MER das páginas 5–7. As associativas usam PK composta, mantendo os IDs originais como UNIQUE. Uma linha por item por movimento; validades/lotes distintos exigem registros separados.
- O endereço do doador foi removido por minimização de dados; CPF opcional para deduplicação e endereço do beneficiário para atendimento. Não cadastrar dados reais no protótipo.
- A entrada ocorre no registro da doação, conforme UC03; status de triagem é informativo e não reserva o saldo. Entregas são registradas como concluídas. Controle de lotes, cancelamentos/estornos, gestão de catálogo/usuários, relatórios, OpenAPI/Swagger, paginação, validação completa de documentos e hardening permanecem pendentes. Não excluir movimentos diretamente no banco.
- A estrutura foi criada por arquivos, não pela execução do gerador vp create, pois o CLI não estava disponível neste ambiente.
- Validação local: sintaxe JavaScript verificada. Dependências, MySQL, navegador, fluxos integrados e publicação ainda precisam ser verificados no ambiente do aluno.

## Roteiro de teste manual
- Abrir localhost:5173 e conferir status ok e data/hora; obter captura real com barra de endereço.
- Sem token, GET /api/doadores deve retornar 401. Login com senha errada deve retornar 401.
- Com o login demo, cadastrar um doador e um beneficiário fictícios.
- Registrar doação de 10 kg de arroz e verificar saldo 10; registrar entrega de 3 kg e verificar saldo 7.
- Tentar entregar 8 kg: esperar erro e saldo 7, sem novo registro.
- Tentar quantidade zero ou negativa e e-mail de doador repetido: esperar rejeição.
- Abrir o repositório público em janela anônima e confirmar que `.env` não consta; `.env.example` deve constar.
