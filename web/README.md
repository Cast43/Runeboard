# Runeboard

Protótipo web de estratégia por cartas para dois jogadores. Inclui três facções, campo 5×5, invocação, avanço automático, combate, bases, mana, coleção, treino e salas privadas por código. A interface está em português.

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
