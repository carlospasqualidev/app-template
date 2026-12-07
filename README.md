# App Template

Template de aplicativo **React Native + Expo** (SDK 58, New Architecture) reutilizável entre projetos, partindo do zero — sem biblioteca de UI, com componentes próprios.

> A fonte de verdade de convenções e comportamento é o [`CLAUDE.md`](CLAUDE.md), com os guias de referência em [`docs/`](docs/): [Definition of Done](docs/definition-of-done.md), [guardrails](docs/guardrails.md), [convenções](docs/conventions.md) e [testes](docs/testing-guide.md). Leia-o antes de contribuir.

## Stack

- **Expo Router** (rotas file-based) + **TanStack Query** (server state)
- **Zustand** (client state global) • **React Hook Form + Zod** (formulários)
- **Unistyles** (estilo com tema/variantes, claro + escuro automático) + a11y nos próprios componentes (props `accessibility*` do RN; **rn-primitives** só no checkbox)
- **Axios** (cliente HTTP com interceptors) • **sonner-native** (toast)
- **Jest + React Native Testing Library** (unit/integração) • **Maestro** (E2E)
- ESLint (`eslint-config-expo` + `eslint-plugin-security`) + Prettier + Husky + lint-staged
- **Node 26 LTS (>= 26.13)** (`.nvmrc` e `engines`) • **pnpm 12** via Corepack

Plataformas: Android e iOS. Web não é suportado (o token de sessão vive no `expo-secure-store`, que não tem web).

O app roda em **development build** (não em Expo Go — Unistyles tem código nativo).

## Começando

O Node 26 não traz o Corepack: instale-o uma vez com `npm i -g corepack` e o `packageManager` do `package.json` fixa o pnpm.

```bash
npm i -g corepack         # uma vez, no Node 26
pnpm install
cp .env.example .env      # preencha EXPO_PUBLIC_API_URL
pnpm exec expo run:android      # gera e instala o dev build (uma vez)
pnpm exec expo start            # inicia o Metro
```

A sessão vem em **modo fake** (aceita qualquer credencial) — veja como plugar o backend em `src/services/session/sessionService.ts`.

### Build Android no Windows: `ninja: error: mkdir(...): No such file or directory`

Sintoma: `pnpm exec expo run:android` falha no build nativo (CMake) com `ninja: error: mkdir(CMakeFiles/...): No such file or directory`, em `expo-updates`, `react-native-screens` e no codegen do `react-native-gesture-handler` 3.

Causa: o CMake 3.22.1, padrão do Android Gradle Plugin, traz o ninja 1.10.2, que estoura o limite de caminho do Windows (o caminho passa de 260 caracteres, mesmo com o projeto em `D:\w\a2`). O `nodeLinker: hoisted` do `pnpm-workspace.yaml` encurta os caminhos do `node_modules`, mas já não basta sozinho no RN 0.88 com gesture-handler 3.

Contorno:

1. No Android Studio, em SDK Manager > SDK Tools, instale o **CMake 3.31.6** (ninja 1.12.1; serve qualquer CMake >= 3.31).
2. Em `android/local.properties`, aponte para ele: `cmake.dir=<caminho do SDK>/cmake/3.31.6` (ex.: `C:/Users/<você>/AppData/Local/Android/Sdk/cmake/3.31.6`). O arquivo é gerado e não é versionado: `expo prebuild` e `--clean` podem recriá-lo, então confira a linha antes de rebuildar.
3. Ative os caminhos longos no Windows: `LongPathsEnabled=1` em `HKLM\SYSTEM\CurrentControlSet\Control\FileSystem` (PowerShell como administrador: `Set-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1`) e reinicie o terminal.

Os fluxos Maestro sobre o dev build podem exigir ajuste do host do Metro no emulador (quando `10.0.2.2` não responde): ver [`.maestro/README.md`](.maestro/README.md#troubleshooting).

## Scripts

| Comando                 | O que faz                                                 |
| ----------------------- | --------------------------------------------------------- |
| `pnpm run go`           | Inicia o Metro (`expo start`)                             |
| `pnpm run dev`          | Gera e roda o dev build Android                           |
| `pnpm run lint`         | ESLint                                                    |
| `pnpm run typecheck`    | `tsc --noEmit`                                            |
| `pnpm test`             | Jest                                                      |
| `pnpm run test:related` | Jest só nos testes afetados pelas mudanças não commitadas |
| `pnpm run check`        | lint + typecheck + test (rode antes de empurrar)          |
| `pnpm run test:e2e`     | Maestro (precisa do CLI — ver `.maestro/README`)          |
| `pnpm run format`       | Prettier                                                  |

O `pre-commit` roda ESLint + Prettier nos arquivos staged; o `pre-push` roda typecheck + test.

## Atualizar dependências

O `pnpm-workspace.yaml` tem `minimumReleaseAge: 10080`: o pnpm não instala versão publicada há menos de 7 dias. Para um patch de segurança que não pode esperar, adicione a versão exata em `minimumReleaseAgeExclude` (por exemplo `- axios@1.21.2`) e remova a linha depois de 7 dias.

O `node` do `eas.json` (`26.14.0`, igual nos três perfis) **não foi verificado em build EAS**: o build Android deste template roda local, sem EAS.

## Estrutura

```
src/
├── app/         # Expo Router — rotas finas ((auth) público, (app) protegido)
├── components/  # componentes próprios (Unistyles; rn-primitives só no checkbox); form/ agrupa o kit
├── hooks/       # hooks reutilizáveis
├── lib/         # utilidades puras (env, queryClient, toast, getInitials, release) e PostHog (analytics, posthog, analyticsUser, screenTracking, errorReporting)
├── screens/     # implementação das telas (uma pasta por feature)
├── services/    # api/ (cliente) + <módulo>/ (chamadas + schemas Zod)
├── stores/      # Zustand (sessão)
└── types/       # tipos de domínio
unistyles.ts     # tema (cores, tipografia, breakpoints)
```

## Convenções essenciais

- **Estilo só via Unistyles** (`StyleSheet` + `theme.colors.*`/`theme.gap(n)`) — nunca hex/px cravado.
- **Texto sempre pelo `@/components/text`**; toda tela usa `@/components/screen` como raiz.
- **Dados do servidor sempre via TanStack Query**; chamadas de API vivem em `src/services/<módulo>/`.
- **Formulários sempre com `useZodForm` + campos de `@/components/form`**, validados por Zod.
- **Token de sessão em `expo-secure-store`** (nunca `AsyncStorage`).
- **UI em pt-BR**, código em inglês. Suporte a **claro e escuro** é obrigatório em todo componente/tela.
- **Erro de render nas rotas de `(app)`** cai no `ErrorBoundary` do layout, que mostra o `ErrorFallback` e reporta ao PostHog um erro saneado (sem mensagem nem dado pessoal). Ponto aberto: `(auth)` e `+not-found` seguem sem limite de erro, então um erro de render ali não é reportado.

Regras gerais no [`CLAUDE.md`](CLAUDE.md), com a versão curta de a11y, LGPD/PII e object injection; o detalhe está em [`docs/claude/ui-telas.md`](docs/claude/ui-telas.md) (a11y) e [`docs/claude/seguranca.md`](docs/claude/seguranca.md) (LGPD/PII, object injection); rotas, HTTP, formulários, componentes e tema em [`docs/conventions.md`](docs/conventions.md); testes em [`docs/testing-guide.md`](docs/testing-guide.md).

## Builds (EAS)

Perfis em [`eas.json`](eas.json): `development` (dev client), `preview` (interno) e `production`. Para E2E 100% estável, rode o Maestro contra um build `preview`/`release` (não sobre o Metro).

Cada build fica preso ao canal de mesmo nome do perfil (`development`, `preview`, `production`) e recebe os updates publicados nele. A versão nativa (`versionCode`) é controlada pelo EAS (`appVersionSource: "remote"`, com `autoIncrement` em `preview` e `production`).

### EAS Update

O template já traz o `expo-updates` instalado, com `runtimeVersion` pela política `fingerprint`: o runtime muda sozinho quando muda algo nativo (dependência nativa, config plugin, `app.json` que afeta o build), e um update só chega a builds com o mesmo fingerprint. A versão do app e o id do update em execução ficam disponíveis em `getAppRelease()` (`src/lib/release.ts`); sem update aplicado, o id vem `null`.

No template, `updates.enabled: false` e a ausência de `updates.url` e de `extra.eas.projectId` no `app.json` são intencionais: o template não tem projeto no EAS, e cada app derivado cria o seu. Não preencha esses campos com valor fictício.

#### Ao virar projeto real

1. `eas init`: cria o projeto no EAS e grava o `extra.eas.projectId` no `app.json`.
2. `eas update:configure`: grava o `updates.url` no `app.json` e confere os canais do `eas.json`.
3. Troque `updates.enabled` para `true` no `app.json`, mantendo o `updates.url` e o `projectId` escritos pelos comandos acima.
4. Gere um build novo (`eas build --profile preview` ou `production`): o update só chega a builds gerados depois de ligar o recurso.
5. Publique com `eas update --channel <canal>`.

### iOS

O `app.json` ainda não tem o bloco `ios`: faltam o `bundleIdentifier` e o `buildNumber`. Sem o `bundleIdentifier` não dá para gerar build iOS; o `buildNumber` pode continuar fora do `app.json`, porque com `appVersionSource: "remote"` o EAS controla esse número. O identificador é decisão de cada projeto (precisa ser registrado na conta Apple do cliente), por isso o template não define um. Para gerar iOS, adicione `ios.bundleIdentifier`, configure as credenciais da Apple no EAS (`eas credentials`) e gere o build com `eas build --platform ios`.

## Analytics (PostHog)

O template já vem instrumentado com o PostHog (`posthog-react-native`), mas **desligado** até você preencher as variáveis. Esta seção cobre só o app; o back e o front têm as próprias variáveis nos READMEs deles.

### Ligar num projeto novo

1. Crie um projeto no PostHog e copie a chave de API dele e o host da região escolhida.
2. Cadastre as duas variáveis no ambiente do EAS do perfil que vai enviar eventos. O `eas.json` liga cada perfil (`preview`, `production`) ao ambiente de mesmo nome:

   ```bash
   eas env:create --environment production --name EXPO_PUBLIC_POSTHOG_API_KEY --value <chave-do-projeto-posthog> --visibility plaintext
   eas env:create --environment production --name EXPO_PUBLIC_POSTHOG_HOST --value https://eu.i.posthog.com --visibility plaintext
   ```

   Repita com `--environment preview` se o build `preview` também deve enviar, ou cadastre pelo painel do projeto no EAS. Não use a visibilidade `secret`: variável `EXPO_PUBLIC_*` vai em texto no bundle. O `.env` está no `.gitignore` e não sobe para o build do EAS; ele vale só para build local (`expo run:android`), e aí basta preencher as duas variáveis nele (o `.env.example` já traz o host de exemplo). O perfil `development` gera build com `__DEV__`, que nunca envia.

3. Gere um build novo: as variáveis `EXPO_PUBLIC_*` entram no bundle na hora do build.

O SDK só liga com chave **e** host **e** fora de `__DEV__` (build de produção). Chave sem host, host sem chave ou `__DEV__` deixam o app subindo normalmente, sem enviar nada: é o comportamento esperado, não defeito. Um host que não é URL válida, esse sim, derruba o app no boot com "Variáveis de ambiente inválidas".

### O que já vem pronto

- **Identificação:** no login o app chama `identify` com o `user.id` e só as propriedades `is_internal` e `company_id`, **sem `name` nem `email`**, e registra as duas como super properties; no logout chama `reset`, que as apaga, e registra de novo só as globais do app (`src/lib/analyticsUser.ts`).
- **Globais:** `app_environment`, `app_platform`, `app_name`, `app_version`, `company_id` e `is_internal`. As quatro primeiras ficam registradas no SDK desde o início e vão em todo evento. `is_internal` e `company_id` são registrados no `identify` e apagados no `reset`: com usuário identificado, todo evento (inclusive `$screen` e `$exception`) leva as duas; sem usuário, nenhuma. `company_id`, `app_environment` e `app_version` saem omitidos quando ausentes ou vazios.
- **`app_update_id`:** extensão **só do app**, fora da convenção comum dos três templates. É o id do update em execução (`null` sem update) e entra como global.
- **Telas:** o `ScreenTracker` envia `$screen` a cada troca de tela. O nome é o padrão da rota (`/users/[id]`), sem grupo `(x)` e sem query. Só o valor de segmento `[id]` vai como propriedade; o catch-all `[...x]` **não envia valor** e aparece só no nome. `$pageleave` não existe no app.
- **Erro de render:** o `ErrorBoundary` de `(app)` reporta a exceção só com nome, código e frames `at ...`, mais o nome da tela; a mensagem nunca sai.

### Como adicionar um evento

1. Declare a constante em `ANALYTICS_EVENTS` (`src/lib/analytics.ts`) e atualize o teste que trava os valores (`src/tests/lib/analytics/analytics.test.ts`). Os nomes são os mesmos nos três templates.
2. Emita por `captureUserEvent(evento, user)` (`src/lib/analyticsUser.ts`), que monta as propriedades globais a partir do `user`. O `captureAnalyticsEvent` (`@/lib/posthog`) é o nível abaixo: exige as globais completas (`getAnalyticsGlobalProperties()` mais `is_internal`) e não preenche nada.
3. Nunca chame `posthog.capture` direto: as globais seguem indo (são super properties) e o `before_send` continua valendo, mas você perde a checagem de tipo que barra as chaves proibidas e a amarração do evento ao vocabulário de `ANALYTICS_EVENTS`.

Hoje o evento **não aceita propriedade própria**: a convenção compartilhada (ADA-1.1) admite só as globais. Para enviar uma propriedade específica de um evento, é preciso estender `AnalyticsEventProperties` (`src/lib/analytics.ts`) e o wrapper `captureAnalyticsEvent`.

Eventos que existem: `user_signed_in`, `user_signed_out` e `user_registered`. O `job_executed` existe na constante por paridade com o back, mas nada no app o emite.

### O que não fazer

- Nunca mande estas chaves em propriedade de evento: `password`, `token`, `authorization`, `cpf`, `cnpj`, `email`. O tipo `AnalyticsCapture` recusa a chave em compilação, inclusive por spread, e o `before_send` de `src/lib/posthog.ts` **derruba o evento inteiro** se ela aparecer no primeiro nível de `properties`, `$set` ou `$set_once`, em qualquer caixa.
- Não use e-mail como identificador: é o `user.id`.
- Não ligue gravação de sessão sem antes decidir sobre consentimento.
- Não ponha valor de catch-all, query string nem `error.message` em propriedade.

### Filtro de tráfego interno

A propriedade `is_internal` marca quem tem e-mail `@adasoftwarehouse.com` (`INTERNAL_EMAIL_DOMAIN` em `src/lib/analyticsUser.ts`; um app derivado troca o domínio ali). Não contar esse tráfego nos relatórios é **configuração no projeto PostHog**, não código: nas configurações do projeto, ative o filtro de usuários internos e de teste e crie a regra `is_internal` igual a `true`. Os nomes e a posição dos menus mudam entre versões do PostHog; confira na documentação oficial. O corte vale para quem já se identificou: eventos sem usuário, como o `$screen` de `/login` antes do login, não carregam `is_internal`.

### Canal de erro

A variável `EXPO_PUBLIC_ERROR_LOG_URL` **saiu** e o PostHog assumiu o reporte de erro. Quem migra um projeto que a usava deve removê-la do `.env`.

### Como verificar

Em `__DEV__` nada é enviado, então não procure evento ali. Gere um build de produção (não `__DEV__`) com a chave e o host de um projeto PostHog de teste, entre e saia do app e confira no PostHog os eventos `user_signed_in`, `user_signed_out` e `$screen`. O projeto de teste é do ADA-1.11 (Tester); o template não traz projeto.

### Pontos em aberto

- O `app.json` ainda não tem o bloco `ios`: veja [iOS](#ios).
- `(auth)` e `+not-found` seguem sem limite de erro: veja o ponto aberto em [Convenções essenciais](#convenções-essenciais).
