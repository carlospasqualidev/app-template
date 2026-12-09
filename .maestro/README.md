# E2E (Maestro)

Fluxos de ponta a ponta que exercitam o app real (modo fake de sessão, sem backend).

Quando rodar e como reportar: [`docs/definition-of-done.md`](../docs/definition-of-done.md#fechamento). Como escrever testes: [`docs/testing-guide.md`](../docs/testing-guide.md).

## Pré-requisitos

1. **Java JDK 11+** e **adb** (Android SDK) no PATH.
2. **Maestro CLI** instalado (não é npm):
   - macOS/Linux/WSL: `curl -fsSL "https://get.maestro.mobile.dev" | bash`
   - **Windows (sem WSL)**: baixe o `maestro.zip` do release (https://github.com/mobile-dev-inc/maestro/releases/latest), extraia em `C:\maestro` e adicione `C:\maestro\bin` ao PATH (`setx PATH "$env:PATH;C:\maestro\bin"`). Abra um novo terminal. Requer Java. (Windows nativo pode ser instável — o WSL é o caminho oficialmente suportado.)
2. **Emulador Android** (ou device) com o **dev build** instalado e rodando:
   `pnpm exec expo run:android` (uma vez), depois `pnpm exec expo start`.

## Rodar

```bash
maestro test .maestro           # todos os fluxos
maestro test .maestro/login.yaml
maestro studio                  # inspecionar/gravar fluxos interativamente
```

Ou pelo script: `pnpm run test:e2e`.

## Fluxos

- `login.yaml` — autentica (qualquer e-mail válido + senha) e confere que entrou no app.
- `navigation.yaml` — reusa o login e alterna entre as abas Componentes / Feed / Perfil.
- `logout.yaml` — reusa o login, sai pelo Perfil e confere o retorno à tela de login.
- `deletePost.yaml` — no Feed, abre o `ConfirmDialog` de um post, testa cancelar e confirmar (sem assertar remoção permanente — o backend fake restaura o item no refetch).

## Seletores (aprendizados deste projeto)

Os fluxos miram por **texto visível / label de acessibilidade** (placeholders dos inputs, rótulos de aba, títulos de tela) — o mesmo caminho do leitor de tela. Ao mudar textos da UI, atualize os specs.

- **Maestro faz match COMPLETO do texto (regex ancorado)**, não "contém". Para casar uma descrição parcial (ex.: título "Feed" com descrição "Lista com TanStack Query + FlashList + skeleton."), use `.*`: `visible: "Lista com TanStack Query.*"`.
- **Título de tela ≠ rótulo do botão.** Se o título e o CTA tiverem o mesmo texto (ex.: tela "Entrar" + botão "Entrar"), o `tapOn` acerta o título (topo) e não o botão. Por isso o login usa título "Bem-vindo" e botão "Entrar".
- **Prompt de salvar senha (autofill / Samsung Pass)** cobre a tab bar após digitar a senha. O `login.yaml` fecha o diálogo condicionalmente (`when: visible: "Cancelar"`). Alternativa: desligar o autofill no device antes de rodar (`adb shell settings put secure autofill_service null`).
- Use `extendedWaitUntil` (não `assertVisible` seco) após transições/boot para tolerar o tempo do dev build (bundle frio do Metro).

## Troubleshooting

### Todos os fluxos falham logo no primeiro passo (dev launcher por cima do app)

Sintoma: **todos** os fluxos falham com `Assertion is false: "<primeiro texto da tela>" is visible`,
ou o app abre com a tela vermelha `Unable to load script`. Parece regressão geral; não é.

Causa: os fluxos começam com `launchApp: clearState: true`, que apaga o host do Metro gravado no
dev build. Sem ele o launcher do dev client sobe por cima do app e esconde a hierarquia de baixo.

**O caminho recomendado não precisa de root e não depende da porta.** Passe `DEV_SERVER_URL` e o
`shared/openApp.yaml` conecta o dev client por link (`exp+apptemplate://expo-development-client/?url=…`),
sem scan de rede e sem tocar na lista do launcher:

```bash
pnpm exec expo start --dev-client          # Metro (porta padrão 8081)
adb reverse tcp:8081 tcp:8081              # o aparelho alcança o Metro do host
maestro test -e DEV_SERVER_URL=http://localhost:8081 .maestro
```

Funciona igual em **aparelho físico** e em emulador. Sem `DEV_SERVER_URL` o fluxo cai na lista do
launcher (comportamento antigo); com `DEV_SERVER_URL=` vazio nenhum dos dois roda — é o caso do build
de preview/produção, que tem o bundle embutido e não tem launcher.

> **Confira que o Metro é alcançável no endereço que o aparelho usa.** Um `curl localhost:8081` pode
> responder pelo Metro via IPv6 enquanto o aparelho, via `adb reverse`, chega em OUTRO processo que
> publicou `127.0.0.1:8081` (um contêiner Docker, por exemplo) e devolve 404. Teste com
> `curl 127.0.0.1:8081/status`, não com `localhost`. Se a porta estiver ocupada, suba o Metro em outra
> e ajuste os três lugares: `--port`, o `adb reverse` e o `DEV_SERVER_URL`.

### Contorno antigo, só para emulador com root

### Todos os fluxos do dev build falham com `Unable to load script`

Sintoma: o app abre no dev build com a tela vermelha `Unable to load script` e os fluxos falham já no primeiro passo (por exemplo, esperando o e-mail do login).

Causa: os fluxos começam com `launchApp: clearState: true`, que apaga o host do Metro gravado no dev build. Sem ele, o app volta ao padrão do emulador, `10.0.2.2`, e em emulador onde esse endereço não responde (`connect: Network is unreachable`) o bundle nunca carrega.

Contorno (precisa de root no emulador; acrescente `-s <serial>` aos dois comandos se houver mais de um device):

```bash
adb reverse tcp:8081 tcp:8081
adb shell su 0 setprop metro.host localhost
```

O `su` só existe em imagem sem Google Play: use uma imagem Google APIs ou AOSP (ou rode `adb root` antes). Em imagem com Play Store o `setprop` falha com `su: not found`.

O `reverse` leva a porta 8081 do emulador ao Metro do host; a propriedade `metro.host` faz o app procurar o Metro em `localhost`, e sobrevive ao `clearState`. Ela é **volátil**: some no próximo boot do emulador, então repita o `setprop` depois de reiniciá-lo. Com o Metro de pé na 8081 (`pnpm exec expo start`), rode os fluxos de novo. Contra um build release (bundle embutido) isso não é necessário.

## iOS

O `appId` aqui é o package Android (`com.adalovelace.dev.apptemplate`). Para iOS, defina `ios.bundleIdentifier` no `app.json` e ajuste o `appId` dos fluxos (ou mantenha por plataforma).


### Fluxos "falhando" em 3–4 segundos, sem mensagem de asserção

Não é teste quebrado: é a instrumentação do Maestro no aparelho em estado pela metade. O sinal é
inconfundível — duração de segundos, nenhuma mensagem, e `adb shell pidof <appId>` mostra o app sem
rodar. A mensagem real só aparece rodando a instrumentação à mão:

```bash
adb shell am instrument -w dev.mobile.maestro.test/androidx.test.runner.AndroidJUnitRunner
# Error=Unable to find instrumentation target package: dev.mobile.maestro
```

Remédio (não afeta o app nem o dado dele — o Maestro reinstala sozinho na próxima rodada):

```bash
adb uninstall dev.mobile.maestro.test
adb uninstall dev.mobile.maestro
```

Pode ser preciso rodar mais de uma vez: logo após a reinstalação o driver às vezes devolve
`AndroidDriverTimeoutException` enquanto inicializa. Se persistir, reinicie o aparelho.

### O Metro cai sozinho no meio da suíte

Bug do Expo CLI (`TypeError: (intermediate value).reverse is not a function`, no middleware do
inspector). A partir do fluxo em que ele morre, tudo falha com a assinatura do dev launcher.
Sintoma: as falhas começam todas juntas e `curl 127.0.0.1:<porta>/status` não responde. Reinicie o
Metro e rode de novo.

> **Regra prática para triagem:** falha com mensagem de asserção e duração de ~1 min ou mais é
> candidata a defeito real. Falha em segundos, sem mensagem, ou várias falhas começando juntas, é
> ambiente — não gaste tempo lendo o fluxo.

## Quando o backend real entrar no lugar do modo fake

Hoje os fluxos são determinísticos porque o app serve dado de mentira em memória
(`src/services/posts/postsApi.ts`, `src/services/session/fakeSession.ts`). **Ao plugar o backend real,
esse determinismo some** se os fluxos passarem a depender de um servidor com banco semeado.

O que acontece quando isso é feito sem cuidado, medido num projeto da casa em 08/12/2026: a mesma
suíte, no mesmo commit, deu **14 falhas numa rodada e 10 em outra**, com os conjuntos diferindo nos
dois sentidos — porque as asserções dependiam de dado que elas não controlavam, e montar o ambiente
exigia cinco etapas encadeadas e não documentadas.

**Mantenha o E2E apontado para um backend de mentira, não para o servidor real.** O caminho que
funcionou:

1. Um **stub HTTP** no repositório do app, servindo as rotas que o app consome, com resposta por
   usuário e **datas relativas a hoje** (fixture com data cravada expira sozinha).
2. Um **runner** que sobe o stub, roda o Maestro e derruba o stub — para que `test:e2e` continue sendo
   um comando só, sem pré-requisito.
3. Uma **suíte de contrato** que importa os clientes reais do app (não cópias dos schemas) e os roda
   contra o stub, de modo que uma mudança de contrato quebre no `check` em vez de enganar a suíte em
   silêncio. Atenção ao limite: ela valida a FORMA da resposta, não a semântica — um gráfico chegou a
   devolver ponto semanal onde o servidor devolvia âncora mensal e passou verde.
4. Um script separado (`test:e2e:real`) para conferir integração viva quando isso importar — útil, mas
   não deve ser o padrão.
