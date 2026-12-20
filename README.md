# Barbearia Damata — site

Site estático (HTML + CSS + JS, sem build), responsivo, em preto, dourado e branco.

## Estrutura
- `index.html` — página única (início, sobre, serviços, galeria, avaliações, horários, localização, contato)
- `css/style.css` — estilos e animações
- `js/config.js` — **dados para preencher** (WhatsApp, telefone, horários, preços, depoimentos)
- `js/main.js` — comportamento (menu, animações, galeria, "aberto agora")
- `images/` — fotos da galeria

## Antes de publicar, edite `js/config.js`
| Campo | O que acontece enquanto estiver vazio |
|---|---|
| `whatsapp` | Botões "Agendar" levam ao Instagram |
| `telefone` | Não aparece no rodapé |
| `horarios` | Cada dia mostra "A confirmar" e um aviso |
| `precos` | Preço não aparece nos cartões de serviço |
| `depoimentos` | Seção mostra só a nota do Google |

Com os horários preenchidos, o site mostra automaticamente "Aberto agora / Fechado agora".

## Fotos
As fotos atuais são miniaturas. Troque pelos arquivos em tamanho original (mesmos nomes em `images/`) para ficarem nítidas. Para incluir mais fotos, copie um `<button class="gallery__item">` em `index.html`.

## Publicar
Funciona em qualquer hospedagem estática (GitHub Pages, Netlify, Vercel): basta enviar a pasta.
