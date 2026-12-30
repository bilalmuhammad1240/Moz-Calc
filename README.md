# Mizan Finance: Fase 1

1. Crie um projecto Supabase de teste.
2. No SQL Editor, corra `supabase/migrations/0001_fundacao.sql` e depois `supabase/tests/rls.sql` (esperado: "RLS OK").
3. Em Authentication > URL Configuration, adicione `http://localhost:3000/auth/confirm` aos Redirect URLs.
4. Copie `.env.example` para `.env.local` e preencha.
5. `npm install && npm test && npm run build && npm run dev`

Feito: autenticação, rotas protegidas, perfis, 4 fundos, tabela de contas com RLS e auditoria, base visual, leitura/formatação de MT.
Fase 2: contas, saldos iniciais, livro razão. Ainda não: alocação (Fase 3), PWA (Fase 8).

## Cloudflare (Worker moz-calc)

Não envie para `main` antes de validar: o push publica e substitui a aplicação actual. Use um ramo `mizan`.
Build command: `npm run build:cf`. Deploy command: `npx wrangler deploy`.
As variáveis públicas do Supabase já estão em `.env.production`.
