# Runeboard

Protótipo web de estratégia por cartas para dois jogadores. Inclui três facções, campo de 4 colunas por 5 linhas, invocação, avanço automático, combate, bases, mana, coleção, treino e salas privadas por código. A interface está em português.

## Executar

Instale Node.js 18 ou superior. Na pasta `web`, execute:

```sh
npm start
```

Abra http://localhost:3000. Para testar multiplayer, abra duas sessões de navegador independentes, crie uma sala em uma e entre com o código na outra. Para testes pela rede local, use o endereço IP do servidor e libere a porta no firewall. A variável PORT altera a porta e HOST altera o endereço de escuta.

## Disponibilizar na internet

Hospede a pasta web em um serviço que execute Node.js continuamente, configure o comando `npm start` e a variável PORT fornecida pela plataforma. Use HTTPS no proxy da hospedagem. Compartilhe o endereço público com os jogadores. O servidor mantém salas em memória, que expiram após uma hora de inatividade e são perdidas ao reiniciar. Use uma única instância para este protótipo. Para produção, acrescente armazenamento compartilhado, limites de requisições e monitoramento.

## Verificar

`npm test` executa os testes das regras. O servidor valida turno, mana e casas de invocação e envia apenas a mão do próprio jogador. A base Godot existente permanece na raiz, separada da aplicação web.

## Publicação no itch.io

O servidor precisa estar disponível em uma origem HTTPS pública antes de gerar o ZIP final. Ele pode rodar com `npm start` ou pelo Dockerfile desta pasta. A plataforma de hospedagem deve fornecer `PORT` e terminar HTTPS.

Configure no servidor a variável `CORS_ORIGINS` com as origens autorizadas, separadas por vírgulas. Por exemplo:

```sh
CORS_ORIGINS='https://*.itch.zone,https://*.itch.io'
```

Para restringir a um jogo específico, prefira a origem exata do iframe, observada no cabeçalho Origin das requisições no navegador. Origens adicionais podem ser incluídas na lista. O servidor aceita padrões de subdomínio HTTPS como no exemplo.

Depois de obter a URL pública do servidor, gere o arquivo na pasta `web`.

```sh
API_BASE_URL=https://seu-servidor.example npm run build:itch
```

O arquivo resultante é `dist/runeboard-itch.zip`. O endereço acima é um exemplo e deve ser substituído pela URL real. Sem API_BASE_URL, o comando gera somente um modelo que informa que o servidor não está configurado.

No itch.io, crie um projeto do tipo **HTML**, envie o ZIP e marque a opção para jogar no navegador. Configure as dimensões da janela ou a opção de tela cheia. Publique a página quando estiver pronta. Para testar, abra a página publicada em duas sessões independentes e crie e entre em uma sala.

O ZIP inclui apenas os arquivos do cliente. O processo Node.js deve continuar ativo na hospedagem externa. Para partidas públicas em escala, ainda são necessários limites de requisições, persistência e observabilidade.

## Decks

Cada conta pode salvar até 20 decks personalizados. Cada deck contém de 6 a 12 cartas diferentes de uma única facção e cartas neutras. As três facções têm 12 cartas exclusivas cada. Existem 6 cartas neutras, incluindo 3 efeitos de dano a unidades inimigas. Os decks iniciais ficam disponíveis para jogar ou copiar e personalizar, sem ocupar os 20 espaços.

Em **Decks**, crie, edite, selecione ou exclua seus decks. O deck escolhido é usado no treino, nas salas e na fila ranqueada. A partida usa uma cópia do deck no momento da entrada, então edições posteriores não alteram uma partida em andamento. As cartas jogadas voltam ao fundo do monte e são compradas depois das cartas que estavam à sua frente. Decks antigos com menos de 6 cartas precisam ser editados antes de jogar.

Os decks personalizados são associados à conta no PostgreSQL. No desenvolvimento sem banco, são salvos no arquivo local de dados.

## Fila ranqueada e Elo

É necessário criar uma conta com nome de jogador, e-mail e senha para jogar, inclusive no treino e nas salas privadas. Entre com a mesma conta em outro dispositivo para acessar o mesmo Elo. As senhas são armazenadas com scrypt e sal individual. As sessões expiram após 30 dias e podem ser encerradas pelo botão Sair da conta. Esta versão ainda não envia e-mails de verificação ou recuperação de senha.

O botão **Ranqueada** busca outro jogador. A busca começa com diferença máxima de 100 Elo, aumenta 50 a cada 10 segundos e chega a 500. Os jogadores começam com 1000 Elo e o cálculo usa K=32. A classificação mostra as 50 maiores contas. Treino e salas privadas não alteram o Elo.

A desistência conta como derrota. Uma partida ranqueada sem jogada por cinco minutos termina com derrota de quem está com o turno. O servidor calcula o resultado uma única vez. Se o navegador ainda tiver o token de um perfil anônimo antigo, o cadastro pode associar esse perfil à nova conta automaticamente.

### Armazenamento

Sem PostgreSQL, o servidor de desenvolvimento grava as contas e perfis em `data/ranked.json` dentro de `web` localmente ou `/app/data/ranked.json` no contêiner. É possível definir `DATA_DIR` para outro diretório gravável. Use uma única instância. A fila e as partidas ficam na memória e são perdidas em reinícios.

No Render Free, o sistema de arquivos é temporário e os perfis podem desaparecer inclusive quando o serviço adormece. Para preservar o Elo com este armazenamento, use um serviço pago com disco persistente montado em `/app/data`. O Render cobra pelo serviço e pelo disco. Para manter a hospedagem gratuita, será necessário integrar um banco externo persistente. Consulte https://render.com/docs/disks e https://render.com/docs/free.

### Atualizar uma instalação existente

1. Atualize os arquivos de `web` no repositório conectado ao Render, incluindo `ranked.js`, `postgres-ranked.js`, `account-security.js`, `server.js`, `Dockerfile` e os arquivos de `public`.
2. Aguarde o deploy do Render ficar Live.
3. Gere o ZIP com `API_BASE_URL=https://runeboard.onrender.com npm run build:itch` e substitua o arquivo HTML5 no itch.io.

O ZIP do itch.io contém o cliente. A fila e o Elo exigem a versão nova do servidor.


## PostgreSQL permanente

Configure a variável secreta `DATABASE_URL` no serviço Render com a URL de um banco PostgreSQL persistente. O servidor cria as tabelas de perfis e resultados automaticamente. Use a URL interna quando banco e serviço estiverem na mesma rede do Render. Para uma conexão externa que exija TLS, configure também `PGSSL=true` se a URL não especificar SSL. A validação do certificado permanece ativa.

No Render, o PostgreSQL gratuito expira após 30 dias. Para retenção contínua, escolha um banco persistente adequado ao seu orçamento ou um provedor externo. A contratação de recursos pagos pode gerar custos. Consulte https://render.com/docs/free e https://render.com/docs/postgresql-creating-connecting.

Se `DATABASE_URL` não estiver configurada no Render, o cadastro e o jogo ficam indisponíveis para evitar perda silenciosa de contas e classificação. Localmente, sem essa variável, o servidor continua usando o arquivo de desenvolvimento. O arquivo legado `ranked.json`, quando presente no diretório de dados durante a inicialização, é importado sem sobrescrever perfis existentes. Dados já perdidos em uma implantação anterior não podem ser recuperados.

Os resultados são gravados em transações e identificados por partida para impedir duplicação de Elo. A fila e as partidas em andamento continuam na memória e são encerradas se o servidor reiniciar. Use uma única instância do servidor.

Para testar com um banco de testes isolado, execute `TEST_DATABASE_URL=... npm test`. O teste cria tabelas e perfis nesse banco. Não aponte o teste para produção.

## Movimento

A unidade invocada avança uma casa imediatamente. No início de cada turno, as unidades do jogador da vez avançam uma casa, começando pelas mais próximas da base inimiga. Encerrar o turno não move as unidades do jogador que encerrou. Combates e dano à base são resolvidos durante esses avanços.
