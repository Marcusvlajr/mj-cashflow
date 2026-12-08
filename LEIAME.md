# MJ Cashflow

App pessoal de controle financeiro (PWA) para iPhone. Os dados ficam somente no aparelho (IndexedDB), com backup/restauração em JSON.

## Estrutura
- `index.html` — página do app e barra de abas
- `css/styles.css` — visual (modo claro e escuro automáticos)
- `js/db.js` — banco de dados local (IndexedDB)
- `js/app.js` — telas e regras (contas, lançamentos, cartões, orçamentos, metas, investimentos, relatórios, backup)
- `manifest.webmanifest`, `sw.js` — instalação e funcionamento offline
- `icons/` — ícone do MJ Cashflow

## Rodar no Mac
```
cd ~/Projetos/mj-cashflow
./iniciar.sh
```
Abra http://localhost:8000 no navegador.

## Abrir no iPhone
1. iPhone e Mac na mesma rede Wi-Fi; rode `./iniciar.sh` no Mac.
2. No Safari do iPhone, abra o endereço "No iPhone" que o script mostra.
3. Toque em Compartilhar → "Adicionar à Tela de Início".

Importante: os dados ficam ligados ao endereço. Se o IP do Mac mudar, o app abre "vazio".
Para uso definitivo, hospede em HTTPS (ex.: GitHub Pages) e instale a partir desse endereço.
Faça backups com frequência (Mais → Backup e dados).
