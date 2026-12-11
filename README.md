# QueryBank

Repositório de queries SQL para a equipe Otimiza: guardar, buscar e versionar queries SQL em um só lugar.

## O que é

Aplicação web para a equipe Otimiza gerenciar queries SQL do dia a dia, com:

- Busca de queries por título, SQL, empresa ou categoria
- Versionamento das queries
- Login (Supabase Auth), com papéis de administrador e usuário
- Documentos de conhecimento (upload de arquivos `.md` e `.txt`)
- Auditoria por IA das queries

## Tecnologias

- TanStack Start
- React
- TypeScript
- Supabase (Postgres e Auth)
- Drizzle ORM

## Como rodar

```bash
npm i
npm run dev
```

## Estrutura

- `src/routes/` — rotas da aplicação
- `src/lib/` — bibliotecas e utilitários
- `src/server.ts` — código do servidor
- `drizzle/` — migrações do banco de dados
- `supabase/` — configuração do Supabase
