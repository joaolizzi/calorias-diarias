# 🍽️ Calorias & Água

App web para registrar calorias diárias e consumo de água, com login, sincronização na nuvem (Supabase), metas personalizadas e painel administrativo.

## ✨ Recursos

- 🔐 Login e cadastro com Supabase Auth
- 🎯 Goal / onboarding profissional com peso, altura, idade, sexo, atividade e objetivo
- 🧮 Estimativa automática de calorias usando Mifflin-St Jeor + nível de atividade
- 💧 Meta de água estimada a partir do peso
- ✏️ Ajuste manual das metas de kcal e água
- 🍽️ Registro de refeições e alimentos
- 📊 Histórico com gráfico de 7 ou 30 dias
- 🧠 Insights via Gemini
- 🛡️ Painel `/admin` protegido por e-mail e service role no servidor
- 🌙 Interface dark responsiva, instalável no celular (PWA)
- 🔑 Recuperação de senha e conta de visitante que pode virar conta com e-mail
- ☁️ Dados sincronizados em qualquer dispositivo

## 🚀 Como rodar

### 1. Instalar dependências

```bash
npm install
npm run dev
```

Lint, testes (Vitest) e build:

```bash
npm run lint
npm test
npm run build
```

O GitHub Actions (`.github/workflows/ci.yml`) roda os três a cada push no `master` e em pull requests.

A base TBCA (`public/tbca.json`, com kcal e macros por 100 g) já vem commitada. Para atualizá-la, rode `npm run build:tbca` e faça commit do arquivo gerado. O build não baixa mais nada da internet.

### 2. Supabase

Configure no `.env` do front:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua_anon_key
VITE_ADMIN_EMAIL=seu_email_admin
```

Para as funções serverless:

```env
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_ANON_KEY=sua_anon_key
SUPABASE_SERVICE_ROLE_KEY=sua_service_role_key
ADMIN_EMAIL=seu_email_admin
GEMINI_API_KEY=sua_chave
GEMINI_MODEL=gemini-1.5-flash
```

**Nunca use `SUPABASE_SERVICE_ROLE_KEY` com prefixo `VITE_`.** Ela deve existir somente no ambiente server-side (ex.: Vercel).

### 3. Banco de dados

Rode primeiro o SQL original do projeto para criar `profiles`, `water_entries` e `food_entries`. Depois execute, nesta ordem, no SQL Editor do Supabase:

```text
supabase/migrations/20260814_goals_admin.sql      # campos do Goal + índices do admin
supabase/migrations/20260817_workout_plans.sql    # plano semanal de treino
supabase/migrations/20260901_ai_food_history.sql  # histórico das descrições com IA
supabase/migrations/20260923_macros.sql           # metas e registros de macros
supabase/migrations/20261201_base_rls.sql         # garante RLS nas tabelas base
supabase/migrations/20261201_ai_usage.sql         # cota diária de IA por usuário
supabase/migrations/20261202_workout_custom_exercises.sql  # exercícios personalizados na conta
```

Todas são idempotentes (podem ser rodadas de novo sem problema).

### 4. Vercel

Cadastre no projeto da Vercel as mesmas variáveis de ambiente do `.env`, incluindo obrigatoriamente `SUPABASE_SERVICE_ROLE_KEY` e `ADMIN_EMAIL` para o painel administrativo.

Opcionais:

- `AI_DAILY_LIMIT` (padrão 150) e `AI_DAILY_LIMIT_ANON` (padrão 15): usos de IA por dia, por usuário e por visitante anônimo.
- `CRON_SECRET`: quando definido, só o cron da Vercel consegue chamar `/api/keep-alive`.
- `VITE_SENTRY_DSN`: ativa o monitoramento de erros no Sentry (o SDK só é baixado quando definido; envia apenas o id do usuário).

## 🤖 Cota de IA

Todas as rotas de IA (`/api/gemini`, `/api/food-image`, `/api/meal-suggestions`) passam por `server/http.js`:

1. valida o JWT do Supabase;
2. aplica um freio por minuto em memória (contra rajadas);
3. consome a cota diária no banco via `consume_ai_quota()`, que é atômica e não pode ser alterada pelo usuário.

Se a migração `20261201_ai_usage.sql` ainda não tiver sido aplicada, o app continua funcionando e só registra um aviso no log.

## 🎯 Fluxo do Goal

Ao entrar pela primeira vez, o usuário vai para `/goal` e informa seus dados básicos. O app calcula uma meta inicial de calorias e água, mostra o resultado e permite substituir os valores manualmente.

Depois do onboarding, o menu principal apresenta:

- Dashboard
- Meu Goal
- Admin (somente para o e-mail configurado como administrador)

## 🔐 Segurança do Admin

O menu do admin é exibido no front apenas para `VITE_ADMIN_EMAIL`, mas a proteção real acontece em `api/admin.js`: o servidor valida o JWT do Supabase e só libera quem tem `app_metadata.role = 'admin'` ou o e-mail de `ADMIN_EMAIL` **confirmado**. Só então usa `SUPABASE_SERVICE_ROLE_KEY` para ler a visão agregada dos usuários.

Assim, um usuário comum não consegue obter os dados administrativos apenas alterando a interface do navegador.

## 🧮 Cálculo das metas

O cálculo inicial usa a equação de Mifflin-St Jeor para estimar o gasto basal, multiplica pelo nível de atividade e aplica um ajuste moderado de acordo com o objetivo:

- Perder peso: -400 kcal/dia
- Manter peso: 0 kcal/dia
- Ganhar massa: +300 kcal/dia

A hidratação inicial usa aproximadamente 35 ml/kg/dia, arredondada para uma meta prática.

Essas estimativas são um ponto de partida e não substituem avaliação profissional individual.

## 📁 Estrutura principal

```text
calorias-diarias/
├── api/                  # funções serverless (Vercel)
│   ├── admin.js
│   ├── food-image.js     # IA: foto do prato
│   ├── gemini.js         # IA: busca, texto livre, insight, import de treino
│   ├── keep-alive.js     # cron diário
│   └── meal-suggestions.js
├── server/               # código compartilhado das funções
│   ├── gemini-rest.js    # chamada ao Gemini com fallback de modelos
│   └── http.js           # auth, cota de IA, validações
├── src/
│   ├── components/
│   ├── contexts/
│   ├── hooks/            # dados das páginas (useDashboardData, useWorkoutPlan, ...)
│   ├── lib/              # regras puras (cálculos, macros, streaks, parser de treino) + Supabase
│   ├── pages/            # Dashboard, Goal, Treinos, Sugestões, Admin
│   └── styles/
├── supabase/migrations/
├── tests/                # Vitest
└── public/tbca.json
```

## 🛠 Stack

- React 18 + Vite 8
- React Router 7
- Supabase JS 2
- Gemini via API REST (com fallback entre modelos)
- Open Food Facts / TBCA
- Gráficos próprios em SVG

## 📜 Licença

Uso pessoal.
