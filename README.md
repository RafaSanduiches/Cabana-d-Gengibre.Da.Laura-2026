# As cabanas de Natal

## Publicar no GitHub Pages

O site pode ser publicado diretamente no GitHub Pages sem base de dados:

1. Faz o upload de todos os ficheiros da pasta para um repositório GitHub.
2. Em **Settings → Pages**, escolhe **Deploy from a branch**.
3. Seleciona a branch `main` e a pasta `/ (root)`.
4. Guarda as definições e abre o endereço `https://<utilizador>.github.io/<nome-do-repositorio>/`.

Neste endereço GitHub Pages, a sincronização partilhada está desligada: cada dispositivo e perfil de navegador guarda as suas próprias prendas abertas e respostas no `localStorage`. O progresso de um dispositivo não aparece nos outros. Ao voltar a abrir o link no mesmo dispositivo e perfil de navegador, o progresso reaparece.

O mesmo site serve duas cabanas independentes. Cada uma tem o seu próprio projeto Cloudflare Pages e a sua própria base de dados D1:

- **Cabana da Laura:** partilhada pelo Rafael e pela Laura, protegida por Cloudflare Access. As prendas abertas e respostas ficam visíveis aos dois.
- **Cabana pública:** quem tiver o link pode interagir. O estado fica separado e nunca altera a cabana da Laura.

Não há notificações de atividade por email. O PIN que o Cloudflare pode enviar por email serve apenas para autenticar o acesso à cabana privada.

## Publicar os dois sites

1. Mantém o repositório GitHub **Private** e desativa GitHub Pages em **Settings → Pages**.
2. Liga `dad3132434/Laura-sChristmasLoveCabin2026` ao Cloudflare Pages duas vezes, sempre com branch `main`, framework **None**, comando de build vazio e diretório de saída `.`:
   - Projeto `laura-cabin` para a cabana privada.
   - Projeto `cabin-friends` para a cabana pública.
3. Cria duas bases de dados D1 distintas e executa [`database/schema.sql`](./database/schema.sql) em cada uma. A base da Laura deve ser nova e vazia, para as prendas começarem fechadas.
4. Em cada projeto Pages, adiciona uma ligação D1 com nome `CABIN_DB`, apontando para a base correspondente. Define `CABIN_MODE` como `laura` no primeiro projeto e `friends` no segundo.

## Acesso à cabana da Laura

1. Cria a organização Zero Trust no plano **Free** e ativa **One-time PIN** em **Zero Trust → Integrations → Identity providers**.
2. Protege o endereço de produção `laura-cabin.pages.dev` com uma política **Allow** que inclua apenas o Rafael e a Laura. Não uses **Everyone** nem **All valid emails**.
3. Protege também o endereço de produção `pages.dev`, não apenas as pré-visualizações. Segue os passos de [Enable Access on your `*.pages.dev` domain](https://developers.cloudflare.com/pages/platform/known-issues/).
4. Define no projeto `laura-cabin` estas variáveis: `CF_ACCESS_TEAM_DOMAIN` (o URL completo do team domain mostrado pelo Cloudflare), `CF_ACCESS_AUD` (a audiência da aplicação Access) e `ALLOWED_EMAILS` (os dois emails autorizados, separados por vírgula).

O middleware valida a assinatura e a audiência do token Access em todos os pedidos à cabana privada. A cabana pública não exige login.

## Estado partilhado

Cada projeto lê e escreve apenas na sua própria base D1. A página sincroniza prendas abertas e respostas a cada 3,5 segundos. A cabana da Laura começa vazia e as alterações ficam visíveis para as duas pessoas autorizadas. A cabana pública tem estado independente. As quatro molduras permanentes ficam apoiadas em cima da lareira, inclinadas como molduras de mesa; as molduras de recordações ocupam o centro das paredes laterais. Na árvore há pequenos corações dourados para os poemas, cada um com apenas uma folhinha vermelha agrafada. O coração vermelho, com correntes cruzadas e cadeado dourado, fica na parte posterior da árvore e preso até 25 de dezembro de 2026; depois pode ser clicado para abrir a mensagem. A prenda do dia 25 exige 2003 cliques para abrir.

## Reiniciar a cabana da Laura

No modo GitHub Pages, o progresso fica guardado no navegador atual e continua disponível nas próximas visitas ao mesmo link. Para limpar manualmente o progresso local, usa o armazenamento local do navegador. Para reiniciar a cabana publicada da Laura no modo Cloudflare, executa [`database/reset-laura-cabin.sql`](./database/reset-laura-cabin.sql) na base D1 ligada ao projeto Pages `laura-cabin`. Não executes esse ficheiro na base do projeto `cabin-friends`.

Quando os dois projetos tiverem um deploy concluído, os endereços serão `https://laura-cabin.pages.dev` e `https://cabin-friends.pages.dev`, se esses nomes estiverem disponíveis. Não partilhes o link privado até confirmares numa janela privada que o Access pede autenticação.
